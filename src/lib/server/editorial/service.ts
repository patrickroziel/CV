import { normalizeScopePlacement, ScopeValidationError } from "@/lib/server/scope-validation";
import { pinGroup, pinnedInGroup, PIN_LIMIT, PinQuotaError, replacePin, validatePinChanges } from "@/lib/pinning";
import { NOTES_CATEGORIES } from "@/lib/post-taxonomy";
import { scopeRubrics } from "@/lib/scope";
import { randomUUID } from "node:crypto";
import type { LightNote, SocialPost } from "@/lib/types";
import type { StoredContent } from "@/lib/server/portfolio-db";
import { applyLightQuote, type LightQuoteInput } from "@/lib/lights";
import { EditorialError, requireScope, type Principal } from "./config";
import { sha256 } from "./crypto";
import { buildPost, contentHash, seoInfo, pathOf, prepareSchema, stableJson, statusOf, versionOf, type PrepareInput } from "./model";

import { buildLightPublication, type LightPublicationInput } from "./light-publication";

export type Versioned<T> = { value: T; etag: string };
export interface EditorialStore {
  read<T>(key: string): Promise<Versioned<T> | null>;
  write(key: string, value: unknown, etag: string | null): Promise<void>;
}
export type Plan = { id: string; clientId: string; expiresAt: number; input: PrepareInput; beforeVersion: string | null; after: SocialPost; contentSha256: string; restoreBackupId?: string };
export type Backup = { id: string; postId: string; before: SocialPost | null; afterVersion: string; createdAt: string; snapshot: StoredContent };
export type Receipt = { requestHash: string; postId: string; version: string; backupId: string; revision: number };
export const restorableFields = [
  "title","subtitle","articleSubtitle","description","noticeIntro","noticeReply","noticesHidden",
  "explanatoryNotes","tags","bookCoverUrl","bookCoverName","coverSource","coverVideoUrl","coverVideoName",
  "featuredEmbed","youtubeUrl","inlineMedia","fileUrl","fileKind","fileName","bookPdfUrl","bookPdfName",
  "category","episode","chapterOrder","rubricId","collectionId","workId","audiovisualReferences","spoilerWarning","scopeNumbering",
] as const;
export type RestorableField=typeof restorableFields[number];

export class EditorialService {
  constructor(private store: EditorialStore, private canWrite: () => void = () => undefined, private invalidate: () => void = () => undefined) {}
  async current() {
    const current = await this.store.read<StoredContent>("portfolio");
    if (!current || !Number.isSafeInteger(current.value.revision) || !Array.isArray(current.value.data?.socialPosts))
      throw new EditorialError("storage_unavailable", "Document R2 actuel indisponible. Le snapshot de secours ne sera jamais utilisé pour écrire.", 503);
    return current;
  }
  async prepare(principal: Principal, raw: PrepareInput) {
    requireScope(principal, "editorial:write"); this.canWrite();
    const input = prepareSchema.parse(raw);
    const current = await this.current();
    const { before, after } = buildPost(current.value.data, input);
    validatePinChanges(current.value.data.socialPosts, before ? current.value.data.socialPosts.map(p => p.id === after.id ? after : p) : [...current.value.data.socialPosts, after]);
    if (after.visible || before?.visible) requireScope(principal, "editorial:publish");
    const id = randomUUID();
    const plan: Plan = { id, clientId: principal.clientId, expiresAt: Date.now() + 60*60*1000, input, beforeVersion: before ? versionOf(before) : null, after, contentSha256: contentHash(after) };
    await this.store.write(`editorial-plan-${id}`, plan, null);
    return { ...seoInfo(after), planId: id, expiresAt: new Date(plan.expiresAt).toISOString(), id: after.id, path: pathOf(after), status: statusOf(after), beforeVersion: plan.beforeVersion, afterVersion: versionOf(after), contentSha256: plan.contentSha256, changedFields: Object.keys(after).filter((k) => stableJson(after[k as keyof SocialPost]) !== stableJson(before?.[k as keyof SocialPost])), mediaPreserved: true };
  }
  async commit(principal: Principal, args: { planId: string; contentSha256: string; requestId: string }) {
    requireScope(principal, "editorial:write"); this.canWrite();
    const requestKey = sha256(`${principal.clientId}:${args.requestId}`);
    const requestHash = sha256(stableJson(args));
    let current = await this.current();
    const previous = current.value.editorialReceipts?.[requestKey];
    if (previous) {
      if (previous.requestHash !== requestHash) throw new EditorialError("idempotency_conflict", "requestId déjà utilisé pour une autre demande.", 409);
      const stored=current.value.data.socialPosts.find((p)=>p.id===previous.postId);
      return { ...previous, replayed: true, storageVerified:Boolean(stored && versionOf(stored)===previous.version) };
    }
    const plan = (await this.store.read<Plan>(`editorial-plan-${args.planId}`))?.value;
    if (!plan || plan.expiresAt < Date.now() || plan.clientId !== principal.clientId) throw new EditorialError("plan_expired", "Plan absent, expiré ou appartenant à une autre connexion.", 409);
    if (args.contentSha256 !== plan.contentSha256) throw new EditorialError("text_integrity", "L’empreinte du texte validé ne correspond pas au plan.", 409);
    if (plan.restoreBackupId) requireScope(principal, "editorial:restore");
    let before: SocialPost | null, after: SocialPost;
    if (plan.restoreBackupId) {
      before = current.value.data.socialPosts.find((p) => p.id === plan.after.id) ?? null;
      if (!before || versionOf(before) !== plan.beforeVersion) throw new EditorialError("version_conflict", "Version modifiée depuis la préparation de la restauration.", 409);
      after = plan.after;
    } else ({ before, after } = buildPost(current.value.data, plan.input));
    if (versionOf(after) !== versionOf(plan.after)) throw new EditorialError("plan_conflict", "Le résultat a changé depuis la préparation.", 409);
    validatePinChanges(current.value.data.socialPosts, before ? current.value.data.socialPosts.map(p => p.id === after.id ? after : p) : [...current.value.data.socialPosts, after]);
    if (after.visible || before?.visible) requireScope(principal, "editorial:publish");
    const backupId = randomUUID();
    const backup: Backup = { id: backupId, postId: after.id, before, afterVersion: versionOf(after), createdAt: new Date().toISOString(), snapshot: current.value };
    // The durable, immutable, encrypted backup must succeed BEFORE the live CAS.
    await this.store.write(`editorial-backup-${backupId}`, backup, null);
    const receipt: Receipt = { requestHash, postId: after.id, version: versionOf(after), backupId, revision: current.value.revision + 1 };
    const next: StoredContent = { ...current.value, revision: receipt.revision, savedAt: Date.now(), writeSeq: (current.value.writeSeq ?? 0) + 1,
      data: { ...current.value.data, socialPosts: before ? current.value.data.socialPosts.map((p) => p.id === after.id ? after : p) : [...current.value.data.socialPosts, after] },
      editorialReceipts: { ...current.value.editorialReceipts, [requestKey]: receipt },
    };
    await this.store.write("portfolio", next, current.etag);
    this.invalidate();
    current = await this.current();
    const stored = current.value.data.socialPosts.find((p) => p.id === after.id);
    return { ...receipt, replayed: false, storageVerified: Boolean(stored && versionOf(stored) === receipt.version) };
  }
  async prepareRestore(principal: Principal, args: { backupId: string; expectedVersion: string; fields?: RestorableField[] }) {
    requireScope(principal, "editorial:restore"); requireScope(principal, "editorial:write"); this.canWrite();
    const backup = (await this.store.read<Backup>(`editorial-backup-${args.backupId}`))?.value;
    if (!backup?.before) throw new EditorialError("restore_unavailable", "Sauvegarde absente, ou publication créée sans version antérieure. Pour une nouvelle publication, repasser en brouillon.", 404);
    const current = await this.current();
    const post = current.value.data.socialPosts.find((p) => p.id === backup.postId);
    if (!post || versionOf(post) !== args.expectedVersion) throw new EditorialError("version_conflict", "Relire la publication avant de la restaurer.", 409);
    const restored=args.fields?.length
      ? {...post,...Object.fromEntries(args.fields.map(field=>[field,backup.before?.[field]]))} as SocialPost
      : {...backup.before,...(post.seo?{seo:post.seo}:{})};
    try { normalizeScopePlacement(restored,restored,current.value.data.scopeCatalog,current.value.data.socialPosts); }
    catch(error) {
      if(error instanceof ScopeValidationError)throw new EditorialError("scope_placement",error.message,409);
      throw error;
    }
    if (post.visible || restored.visible) requireScope(principal, "editorial:publish");
    validatePinChanges(current.value.data.socialPosts,current.value.data.socialPosts.map(p=>p.id===restored.id?restored:p));
    const id = randomUUID();
    const plan: Plan = { id, clientId: principal.clientId, expiresAt: Date.now()+60*60*1000, input: { operation:"update", id:post.id, expectedVersion: args.expectedVersion, changes:{} }, beforeVersion: args.expectedVersion, after: restored, contentSha256: contentHash(restored), restoreBackupId: backup.id };
    await this.store.write(`editorial-plan-${id}`, plan, null);
    return { planId:id, contentSha256:plan.contentSha256, id:post.id, path:pathOf(post), restoredVersion:versionOf(restored), changedFields:args.fields?.length?args.fields:"Publication ciblée uniquement ; interactions et autres contenus conservés." };
  }
  async listPins(principal: Principal) {
    requireScope(principal, "editorial:read");
    const current = await this.current();
    const groups = new Map<string, SocialPost[]>([
      ...NOTES_CATEGORIES.map(category => [`notes:${category}`, [] as SocialPost[]] as const),
      ...scopeRubrics.map(rubric => [`scope:${rubric}`, [] as SocialPost[]] as const),
    ]);
    for (const post of current.value.data.socialPosts) {
      const key = pinGroup(post);
      if (!groups.has(key)) groups.set(key, []);
      if (post.pinned) groups.get(key)!.push(post);
    }
    return { revision: current.value.revision, groups: [...groups].map(([category, pins]) => ({
      category, count: pins.length, limit: PIN_LIMIT, available: Math.max(0, PIN_LIMIT - pins.length),
      publications: pins.map(post => ({ id: post.id, title: post.title, pinnedAt: post.pinnedAt, version: versionOf(post) })),
    })) };
  }
  async setPin(principal: Principal, args: { id: string; expectedVersion: string; pinned: boolean; replaceId?: string }) {
    requireScope(principal, "editorial:write"); this.canWrite();
    const current = await this.current();
    const posts = current.value.data.socialPosts;
    const before = posts.find(post => post.id === args.id);
    if (!before) throw new EditorialError("not_found", "Publication introuvable.", 404);
    if (versionOf(before) !== args.expectedVersion) throw new EditorialError("version_conflict", "Relire la publication avant de changer son épinglage.", 409);
    if (before.visible !== false) requireScope(principal, "editorial:publish");
    if (args.replaceId && (!args.pinned || before.pinned)) throw new EditorialError("pin_replacement", "Le remplacement exige une nouvelle épingle explicite.", 409);
    const after: SocialPost = { ...before, pinned: args.pinned, pinnedAt: args.pinned ? (before.pinnedAt || new Date().toISOString()) : null };
    if (before.pinned === args.pinned && !args.replaceId) return { id: before.id, pinned: args.pinned, version: versionOf(before), replayed: true, storageVerified: true };
    let replaced: SocialPost[];
    try { replaced = replacePin(posts, after, args.replaceId); }
    catch(error) { if (error instanceof PinQuotaError) throw new EditorialError("pin_quota", error.message, 409); throw error; }
    const nextPosts = replaced.map(post => post.id === after.id ? after : post);
    const backupId = randomUUID();
    await this.store.write(`editorial-backup-${backupId}`, { id: backupId, postId: args.id, before, createdAt: new Date().toISOString(), snapshot: current.value }, null);
    await this.store.write("portfolio", { ...current.value, revision: current.value.revision + 1, savedAt: Date.now(), writeSeq: (current.value.writeSeq ?? 0) + 1, data: { ...current.value.data, socialPosts: nextPosts } }, current.etag);
    this.invalidate();
    const stored = await this.current();
    const actual = stored.value.data.socialPosts.find(post => post.id === after.id);
    const removed = args.replaceId && stored.value.data.socialPosts.find(post => post.id === args.replaceId);
    return { id: after.id, category: pinGroup(after), pinned: after.pinned, replacedId: args.replaceId ?? null,
      version: versionOf(after), revision: stored.value.revision, backupId,
      storageVerified: Boolean(actual && versionOf(actual) === versionOf(after) && (!args.replaceId || (removed && removed.pinned === false))),
      quota: pinnedInGroup(stored.value.data.socialPosts, after).length, limit: PIN_LIMIT };
  }
  async publishLightQuote(principal: Principal, raw: LightQuoteInput) {
    requireScope(principal, "editorial:write"); this.canWrite();
    if (raw.visible) requireScope(principal, "editorial:publish");
    const current = await this.current();
    const notes = Array.isArray(current.value.data.lightNotes) ? current.value.data.lightNotes : [];
    let next: LightNote[];
    try { next = applyLightQuote(notes, raw); }
    catch (error) {
      const code = error instanceof Error ? error.message : "light_quote";
      if (code === "replay") {
        const note = notes.find((item) => item.id === raw.id);
        return { id: raw.id, kind: "quote" as const, quote: note?.text ?? "", author: note?.author ?? "", source: note?.source ?? "", sourceUrl: note?.sourceUrl ?? "", status: note?.visible ? "published" as const : "draft" as const, verified: true, replayed: true, duplicatePrevented: true };
      }
      const duplicate = code.startsWith("duplicate:") ? code.slice("duplicate:".length) : "";
      const message = code === "quote_required" ? "La citation est requise." : code === "source_url" ? "Le lien doit commencer par https://." : code === "already_exists" ? "Cette citation existe déjà. Utiliser update." : duplicate ? `Cette citation existe déjà : ${duplicate}. Utiliser update, sans créer de doublon.` : code === "not_found" ? "Citation introuvable. Aucune création automatique." : code === "not_a_quote" ? "Cette publication Lights n’est pas une citation et n’a pas été modifiée." : "Citation refusée.";
      throw new EditorialError(duplicate ? "duplicate" : code === "not_found" || code === "already_exists" || code === "not_a_quote" ? code : "light_quote", message, code === "not_found" ? 404 : 409);
    }
    const backupId = randomUUID();
    await this.store.write(`editorial-backup-${backupId}`, { id: backupId, postId: raw.id, before: notes.find((note) => note.id === raw.id) ?? null, createdAt: new Date().toISOString(), snapshot: current.value }, null);
    const saved: StoredContent = { ...current.value, revision: current.value.revision + 1, savedAt: Date.now(), writeSeq: (current.value.writeSeq ?? 0) + 1, data: { ...current.value.data, lightNotes: next } };
    await this.store.write("portfolio", saved, current.etag);
    this.invalidate();
    const stored = (await this.current()).value.data.lightNotes?.find((item) => item.id === raw.id);
    const expected = next.find((item) => item.id === raw.id);
    const verified = Boolean(stored && expected && stored.kind === "quote" && stored.text === expected.text && (stored.author ?? "") === (expected.author ?? "") && (stored.source ?? "") === (expected.source ?? "") && (stored.sourceUrl ?? "") === (expected.sourceUrl ?? "") && stored.visible === expected.visible);
    return { id: raw.id, kind: "quote" as const, quote: stored?.text ?? "", author: stored?.author ?? "", source: stored?.source ?? "", sourceUrl: stored?.sourceUrl ?? "", status: stored?.visible ? "published" as const : "draft" as const, verified, replayed: false, duplicatePrevented: false, backupId };
  }
  async publishLight(principal: Principal, input: LightPublicationInput) {
    requireScope(principal, "editorial:write");
    this.canWrite();
    const current = await this.current();
    const notes = current.value.data.lightNotes ?? [];
    const before = notes.find(note => note.id === input.id);
    const after = buildLightPublication(input, before);
    if (before?.visible || after.visible) requireScope(principal, "editorial:publish");
    if (before && stableJson(before) === stableJson(after)) return { ...before, verified: true, replayed: true };
    if (before && input.operation === "create") throw new EditorialError("already_exists", "Identifiant Lights déjà utilisé.", 409);
    if (after.kind === "quote" && notes.some(n => n.id !== after.id && n.kind === "quote" && n.text.toLowerCase() === after.text.toLowerCase()))
      throw new EditorialError("duplicate", "Cette citation existe déjà.", 409);
    const backupId = randomUUID();
    await this.store.write(`editorial-backup-${backupId}`, { id: backupId, postId: after.id, before: before ?? null, snapshot: current.value, createdAt: new Date().toISOString() }, null);
    const lightNotes = before ? notes.map(note => note.id === after.id ? after : note) : [after, ...notes];
    await this.store.write("portfolio", { ...current.value, revision: current.value.revision + 1, savedAt: Date.now(),
      writeSeq: (current.value.writeSeq ?? 0) + 1, data: { ...current.value.data, lightNotes } }, current.etag);
    this.invalidate();
    const stored = (await this.current()).value.data.lightNotes?.find(note => note.id === after.id);
    return { ...after, backupId, replayed: false, verified: !!stored && stableJson(stored) === stableJson(after) };
  }
  async setVideoPoster(principal: Principal, raw: { id: string; mediaId: string; posterUrl: string }) {
    requireScope(principal, "editorial:write"); this.canWrite();
    let posterUrl: string;
    try {
      const parsed = new URL(raw.posterUrl.trim());
      const origin = process.env.R2_PUBLIC_URL ? new URL(process.env.R2_PUBLIC_URL).origin : "https://media.patrickroziel.com";
      if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.origin !== origin || !/\.(?:jpe?g|png|webp|avif)$/i.test(parsed.pathname)) throw new Error("poster");
      posterUrl = parsed.toString();
    } catch { throw new EditorialError("media_source", "La miniature doit être une image https déjà enregistrée sur le média du site.", 400); }
    const current = await this.current();
    const notes = Array.isArray(current.value.data.lightNotes) ? current.value.data.lightNotes : [];
    const light = notes.find((note) => note.id === raw.id);
    let lightNotes = notes;
    let socialPosts = current.value.data.socialPosts;
    if (light) {
      if (light.kind !== "video") throw new EditorialError("not_a_video", "Cette publication Lights n’est pas une vidéo.", 409);
      if (light.visible !== false) requireScope(principal, "editorial:publish");
      lightNotes = notes.map((note) => note.id === light.id ? { ...note, posterUrl, thumb: note.thumb || posterUrl } : note);
    } else {
      const post = socialPosts.find((item) => item.id === raw.id);
      if (!post) throw new EditorialError("not_found", "Publication ou vidéo introuvable.", 404);
      if (post.visible !== false) requireScope(principal, "editorial:publish");
      let found = false;
      const inlineMedia = (post.inlineMedia ?? []).map((item) => {
        if (item.id !== raw.mediaId || item.type !== "video") return item;
        found = true;
        return { ...item, posterUrl };
      });
      const featured = !found && raw.mediaId === "featured" && post.featuredEmbed?.type === "video" ? (found = true, { ...post.featuredEmbed, posterUrl }) : post.featuredEmbed;
      if (!found) throw new EditorialError("not_found", "Cette publication ne contient pas cette vidéo.", 404);
      socialPosts = socialPosts.map((item) => item.id === post.id ? { ...item, inlineMedia, featuredEmbed: featured } : item);
    }
    const backupId = randomUUID();
    await this.store.write(`editorial-backup-${backupId}`, { id: backupId, postId: raw.id, before: light ?? socialPosts.find((item) => item.id === raw.id) ?? null, createdAt: new Date().toISOString(), snapshot: current.value }, null);
    const saved: StoredContent = { ...current.value, revision: current.value.revision + 1, savedAt: Date.now(), writeSeq: (current.value.writeSeq ?? 0) + 1, data: { ...current.value.data, socialPosts, lightNotes } };
    await this.store.write("portfolio", saved, current.etag);
    this.invalidate();
    return { id: raw.id, mediaId: raw.mediaId, posterUrl, backupId };
  }
}
