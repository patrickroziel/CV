import { applyArticleSeo, articleRoutes, ArticleSeoError } from "@/lib/seo-article-routes";
import { languageUrl } from "@/lib/editions/urls";
import { normalizeScopePlacement, ScopeValidationError, scopePlacementFields } from "@/lib/server/scope-validation";
import {trackEnglishReviews} from "../english-review";
import { migrateReferenceExplanatoryNote, validateExplanatoryNotes } from "@/lib/explanatory-notes";
import { z } from "zod";
import sanitizeHtml from "sanitize-html";
import { parseDocument } from "htmlparser2";
import type { InlinePostMedia, PortfolioData, SocialPost, Translatable } from "@/lib/types";
import { getL } from "@/lib/i18n-content";
import { AIR_CATEGORIES, NOTES_CATEGORIES, coercePostCategory } from "@/lib/post-taxonomy";
import { EditorialError, editorialBase } from "./config";
import { isCoverVideoUrl } from "@/lib/cover-motion";
import { stableJson, versionOf } from "./fingerprint";
export { stableJson, versionOf, contentHash } from "./fingerprint";

const localized = z.union([z.string().max(600_000), z.object({ fr: z.string().max(600_000).optional(), en: z.string().max(600_000).optional(), pl: z.string().max(600_000).optional(), es: z.string().max(600_000).optional() }).strict()]);
const url = z.string().url().max(2048).refine((v) => { const u = new URL(v); return u.protocol === "https:" && !u.username && !u.password; }, "URL HTTPS requise");
const mediaId = z.string().regex(/^[a-zA-Z0-9_-]{8,80}$/);
const embed = z.object({ type: z.enum(["youtube", "vimeo", "x", "image", "video"]), url, posterUrl: url.optional() }).strict();
const imageEmbed = z.object({
  id: mediaId, type: z.literal("image"), url, locale: z.enum(["fr", "en", "pl", "es"]).optional(),
  alt: z.string().max(300).optional(), caption: localized.optional(), credit: z.string().max(300).optional(), license: z.string().max(120).optional(),
}).strict();
const carouselItem = z.object({
  id: mediaId, type: z.enum(["image", "youtube", "x", "file"]), url, locale: z.enum(["fr", "en", "pl", "es"]).optional(), caption: localized.optional(),
  alt: z.string().max(300).optional(), credit: z.string().max(300).optional(), license: z.string().max(120).optional(),
}).strict();
const inline = z.union([
  imageEmbed,
  embed.extend({ id: mediaId }).strict(),
  z.object({ id: mediaId, type: z.literal("carousel"), title: z.string().max(160), items: z.array(carouselItem).min(1).max(24) }).strict(),
  z.object({ id: mediaId, type: z.literal("text"), title: z.string().max(160), body: z.string().max(40_000), format: z.literal("rich").optional() }).strict(),
]);
const replacementSchema = z.object({
  id: z.string().describe("Identifiant existant du média à remplacer."),
  type: z.enum(["image", "text", "youtube", "vimeo", "x", "video"]).describe("image pour une infographie, text pour un encadré."),
  locale: z.enum(["fr", "en", "pl", "es"]).nullable().optional(),
  url: z.string().nullable().describe("URL publique déjà importée, ou null pour un encadré de texte."),
  alt: z.string().nullable(),
  caption: z.string().nullable(),
  credit: z.string().nullable(),
  license: z.string().nullable(),
  title: z.string().nullable(),
  body: z.string().nullable().describe("Texte HTML de l’encadré si type vaut text, sinon null."),
  posterUrl: z.string().nullable().optional().describe("URL https de la miniature, ou null."),
}).strict();
const inlineIdList = z.array(z.string()).optional();
const explanatoryNote = z.object({ id: z.string().regex(/^[a-zA-Z0-9_-]{8,80}$/), body:z.string().min(1).max(5000), sourceUrl:url.optional() }).strict();
const explanatoryNotes = z.object({ fr:z.array(explanatoryNote).max(100).optional(),en:z.array(explanatoryNote).max(100).optional(),pl:z.array(explanatoryNote).max(100).optional(),es:z.array(explanatoryNote).max(100).optional() }).strict();
export const changesSchema = z.object({
  ...scopePlacementFields,
  seo: z.object({slugPl:z.string().max(90).optional(),titlePl:z.string().max(120).optional(),descriptionPl:z.string().max(320).optional(),slugEn:z.string().max(90).optional(),slugFr:z.string().max(90).optional(),titleEn:z.string().max(120).optional(),titleFr:z.string().max(120).optional(),descriptionEn:z.string().max(320).optional(),descriptionFr:z.string().max(320).optional()}).strict().optional().describe("SEO : slugs EN/FR/PL stables, chaîne vide pour régénérer, titre et description facultatifs. Modifier explicitement un slug conserve les anciennes adresses."),
  title: localized.optional(), subtitle: localized.optional(), articleSubtitle: localized.optional(), description: localized.optional(),
  noticeIntro: localized.optional().describe("Mention introductive personnalisée par langue ; chaîne vide pour le défaut de cette langue."),
  noticeReply: localized.optional().describe("Droit de réponse personnalisé par langue ; chaîne vide pour le défaut de cette langue."),
  noticesHidden: z.boolean().optional(),
  explanatoryNotes: explanatoryNotes.optional().describe("Notes par langue. Chaque note a un ID stable. Insérer [[NOTE:id]] dans la description de la même langue. Les langues absentes sont conservées ; [] vide la langue."),
  category: z.enum([...NOTES_CATEGORIES, ...AIR_CATEGORIES]).optional(), tags: z.array(z.string().min(1).max(100)).max(50).optional(),
  episode: z.string().max(40).nullable().optional(), chapterOrder: z.number().int().min(0).max(10000).nullable().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  bookCoverUrl: url.nullable().optional(), bookCoverName: z.string().max(255).nullable().optional(), coverSource: z.enum(["wip", "web", "cloudflare"]).nullable().optional(),
  coverVideoUrl: z.string().optional().describe("Couverture animée. URL https déjà sur media.patrickroziel.com, fichier .mp4 ou .webm. Chaîne vide pour retirer seulement la vidéo. Omettre pour la conserver. Ne modifie pas la photographie fixe."),
  coverVideoName: z.string().optional().describe("Nom du fichier de la couverture animée. Chaîne vide avec une URL vide pour l’effacer. Omettre pour le conserver."),
  featuredEmbed: embed.nullable().optional(), youtubeUrl: url.nullable().optional(), inlineMedia: z.array(inline).max(50).optional(),
  removeInlineMedia: inlineIdList.describe("Tableau d’identifiants à supprimer. Le serveur retire aussi leurs marqueurs. Omettre le champ s’il n’y a rien à supprimer."),
  replaceInlineMedia: z.array(z.string()).optional().describe("Identifiants autorisés à changer dans inlineMedia."),
  fileUrl: url.nullable().optional(), fileKind: z.enum(["pdf", "image"]).nullable().optional(), fileName: z.string().max(255).nullable().optional(),
  bookPdfUrl: url.nullable().optional(), bookPdfName: z.string().max(255).nullable().optional(),
}).strict();
export const prepareSchema = z.object({
  operation: z.enum(["create", "update"]),
  id: z.string().uuid().describe("ID existant pour update ; UUID stable choisi une seule fois pour create."),
  expectedVersion: z.string().regex(/^[a-f0-9]{64}$/).optional().describe("Version renvoyée par editorial_get, obligatoire pour une mise à jour."),
  section: z.enum(["notes", "scope"]).optional().describe("Scope correspond au champ interne historique air et aux URL publiques /scope/."),
  status: z.enum(["draft", "published", "wip"]).optional().describe("wip publie un teaser et garde le corps privé."),
  removeInlineMedia: z.array(z.string()).optional().describe("Tableau d’identifiants à supprimer. Le serveur retire aussi leurs marqueurs."),
  replaceInlineMedia: z.array(replacementSchema).optional().describe("Remplacements. Le même identifiant et le même marqueur sont conservés."),
  changes: changesSchema,
}).strict();
export const mediaUpdateSchema = z.object({
  id: z.string().uuid().describe("UUID de la publication existante."),
  expectedVersion: z.string().describe("Version renvoyée par editorial_get."),
  removeInlineMedia: z.array(z.string()).describe("Identifiants à supprimer. Tableau vide si aucune suppression. Les marqueurs sont retirés automatiquement."),
  replacements: z.array(replacementSchema).describe("Infographies ou encadrés de remplacement. Tableau vide si aucun remplacement."),
}).strict();
export const mediaRemovalSchema = z.object({
  id: z.string().uuid().describe("UUID de la publication existante."),
  expectedVersion: z.string().describe("Version renvoyée par editorial_get."),
  removeInlineMedia: z.array(z.string()).min(1).describe("Identifiants exacts des médias à supprimer. Tableau de chaînes. Le serveur retire aussi les marqueurs. Les autres médias et les intertitres restent."),
}).strict();
export type PrepareInput = z.infer<typeof prepareSchema>;
export type MediaReplacement = z.infer<typeof replacementSchema>;
export const statusOf = (post: SocialPost) => post.visible === false ? "draft" : post.contentHidden ? "wip" : "published";
export const sectionOf = (post: SocialPost) => post.universe === "air" ? "scope" : "notes";
export function seoInfo(post:SocialPost){
  const routes=articleRoutes([post]),route=routes[post.id];
  const urls:Record<string,string>={};
  if(statusOf(post)==="published"){
    for(const locale of ["fr","en"] as const){
      if(typeof post.title==="string"?locale==="fr":post.title[locale]?.trim())urls[locale]=editorialBase()+pathOf(post,locale);
    }
    if(route?.pl)urls.pl=editorialBase()+"/pl/notes/"+route.pl;
  }
  return {urls,seo:{...post.seo,
    modeEn:post.seo?.modeEn??(typeof post.title==="object"&&post.title.en?"auto":"provisional"),
    modeFr:post.seo?.modeFr??(typeof post.title==="string"||post.title.fr?"auto":"provisional"),
    modePl:post.seo?.modePl??(route?.pl?"auto":undefined),
    slugEn:route?.en??post.seo?.slugEn,slugFr:route?.fr??post.seo?.slugFr,slugPl:route?.pl??post.seo?.slugPl,aliases:route?.aliases??post.seo?.aliases}};
}
export const pathOf = (post: SocialPost, locale: "en" | "fr" = "en") => languageUrl(`/${post.universe === "air" ? "scope" : "notes"}/${post.id}`,locale,articleRoutes([post]));
const values = (v: Translatable | undefined): string[] => typeof v === "string" ? [v] : Object.values(v ?? {});

const SAFE_COLOR = /^(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]{1,20}|(?:rgb|rgba|hsl|hsla|lab|lch|oklab|oklch)\([0-9a-zA-Z%\s.,/+-]+\))$/;
const SAFE_FONT_SIZE = /^(?:\d{1,2}(?:\.\d{1,2})?(?:px|rem|em)|var\(--[a-z0-9-]{1,32}\))$/;

/** Refuse unsafe/unsupported markup instead of silently changing validated text. */
export function validateRichText(html: string) {
  const safe = sanitizeHtml(html, {
    allowedTags: ["p", "br", "div", "span", "h2", "h3", "strong", "b", "em", "i", "u", "a", "ul", "ol", "li", "blockquote", "img"],
    allowedAttributes: { "*": ["class", "style", "data-rich-lh", "data-rich-color"], h2: ["id", "class"], h3: ["id", "class"], a: ["href", "target", "rel", "class"], blockquote: ["contenteditable"], img: ["src", "alt", "contenteditable"] },
    allowedClasses: { "*": ["rich-lh", "air-part-title", "rich-link-card", "ghost-link-card", "rich-link-card-img", "rich-link-card-copy", "rich-link-card-eyebrow", "rich-link-card-host", "rich-link-card-category", "rich-link-card-title", "rich-link-card-desc", "rich-link-card-action", "rich-gif", /^rich-spacing-(compact|normal|airy)$/, /^rich-lh-\d+(-\d+)?$/] },
    allowedStyles: { "*": {
      "font-weight": [/^(?:normal|bold|[1-9]00)$/], "font-style": [/^(?:normal|italic)$/], "text-align": [/^(?:left|right|center|justify)$/],
      "text-decoration": [/^underline$/], "line-height": [/^(?:1(?:\.\d{1,2})?|2(?:\.[0-4]\d?|\.5)?)$/],
      "color": [SAFE_COLOR], "font-size": [SAFE_FONT_SIZE],
    } },
    allowedSchemes: ["https", "mailto"], allowProtocolRelative: false, enforceHtmlBoundary: true,
  });
  // Compare parsed structure and exact text, tolerating only HTML serialization
  // and CSS declaration whitespace. Persist the ORIGINAL bytes, never `safe`.
  type HtmlNode={type:string;name?:string;data?:string;attribs?:Record<string,string>;children?:HtmlNode[]};
  const tree=(node:HtmlNode):unknown=>({type:node.type,name:node.name,data:node.data,attrs:Object.fromEntries(Object.entries(node.attribs??{}).map(([key,value])=>[key,key==="style"?value.split(";").map((s)=>s.trim()).filter(Boolean).map((s)=>s.replace(/\s*:\s*/,":")).sort().join(";"):value])),children:node.children?.map(tree)});
  const parsed=parseDocument(html) as unknown as HtmlNode;
  if (stableJson(tree(parseDocument(safe) as unknown as HtmlNode)) !== stableJson(tree(parsed))) throw new EditorialError("html_requires_review", "HTML dangereux ou non pris en charge. Insérer les cartes avec editorial_link_preview, sans les réécrire. Aucun texte n’a été modifié.");
  assertLinkCardMarkup(parsed);
}
function assertLinkCardMarkup(node: { name?: string; attribs?: Record<string, string>; children?: unknown[] }) {
  const name = node.name?.toLowerCase();
  const attrs = node.attribs ?? {};
  if (attrs["data-rich-color"] && !SAFE_COLOR.test(attrs["data-rich-color"].trim())) throw new EditorialError("html_requires_review", "Couleur non autorisée. Aucun texte n’a été modifié.");
  if (name === "img") {
    const classes = (attrs.class ?? "").split(/\s+/).filter(Boolean);
    if (classes.length !== 1 || !["rich-link-card-img", "rich-gif"].includes(classes[0] ?? "") || !/^https:\/\//i.test(attrs.src ?? "") || /\s|javascript:/i.test(attrs.src ?? "")) throw new EditorialError("html_requires_review", "Image de carte non autorisée. Utiliser editorial_link_preview.");
  }
  if (name === "blockquote" && (attrs.class ?? "").split(/\s+/).includes("rich-link-card")) {
    const classes = (attrs.class ?? "").split(/\s+/).filter(Boolean);
    if (classes.some((item) => item !== "rich-link-card" && item !== "ghost-link-card") || (attrs.contenteditable && attrs.contenteditable !== "false")) throw new EditorialError("html_requires_review", "Carte de lien non autorisée. Utiliser editorial_link_preview.");
  }
  if (name === "a" && attrs.href && !/^https:\/\//i.test(attrs.href) && !/^mailto:/i.test(attrs.href)) throw new EditorialError("html_requires_review", "Lien non autorisé.");
  for (const child of node.children ?? []) if (child && typeof child === "object") assertLinkCardMarkup(child as { name?: string; attribs?: Record<string, string>; children?: unknown[] });
}
const normalize = (s: string) => s.normalize("NFKC").toLocaleLowerCase("fr").replace(/[’']/g, "'").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
function identity(post: SocialPost) { return normalize(`${getL(post.title)} ${getL(post.subtitle)}`); }

function mediaUrls(post: SocialPost): string[] {
  return [post.bookCoverUrl, post.coverVideoUrl, post.bookPdfUrl, post.fileUrl, post.youtubeUrl, post.featuredEmbed?.url, post.featuredEmbed?.posterUrl,
    ...(post.inlineMedia ?? []).flatMap((m) => m.type === "text" ? [] : m.type === "carousel" ? m.items.map((i) => i.url) : [m.url, m.type === "video" ? m.posterUrl : undefined]),
  ].filter((v): v is string => Boolean(v));
}
const MEDIA_ID = /^[a-zA-Z0-9_-]{8,80}$/;
function mediaIdSet(...groups: Array<string[] | null | undefined>) {
  const ids = groups.flatMap((group) => group ?? []);
  if (ids.length > 20) throw new EditorialError("media_id", "Vingt identifiants maximum.");
  for (const id of ids) if (!MEDIA_ID.test(id)) throw new EditorialError("media_id", `Identifiant refusé : ${id}.`);
  return new Set(ids);
}
function textOf(value: string | null | undefined) {
  const text = value?.trim();
  return text ? text : undefined;
}
function toInlineReplacement(spec: MediaReplacement): InlinePostMedia {
  if (!MEDIA_ID.test(spec.id)) throw new EditorialError("media_id", `Identifiant refusé : ${spec.id}.`);
  if (spec.type === "text") {
    const body = spec.body?.trim() ?? "";
    if (!body) throw new EditorialError("incomplete", "Le texte de remplacement est vide.");
    if (body.includes("<")) validateRichText(body);
    return { id: spec.id, type: "text", title: spec.title?.trim() ?? "", body, ...(body.includes("<") ? { format: "rich" as const } : {}) };
  }
  const url = spec.url?.trim() ?? "";
  if (!url) throw new EditorialError("incomplete", "Le média de remplacement exige une URL.");
  if (spec.type === "image") return { id: spec.id, type: "image", url, ...(spec.locale ? { locale: spec.locale } : {}), alt: textOf(spec.alt), caption: textOf(spec.caption) ? { fr: textOf(spec.caption) } : undefined, credit: textOf(spec.credit), license: textOf(spec.license) };
  return { id: spec.id, type: spec.type, url, ...(spec.type === "video" && spec.posterUrl ? { posterUrl: spec.posterUrl } : {}) };
}
function stripMarker(html: string, id: string) {
  const marker = `[[MEDIA:${id}]]`;
  return html.replaceAll(`<p>${marker}</p>`, "").replaceAll(marker, "");
}
function mapDescription(value: SocialPost["description"], fn: (html: string) => string): SocialPost["description"] {
  if (typeof value === "string") return fn(value);
  const next = { ...value };
  for (const key of Object.keys(next) as Array<keyof typeof next>) {
    const text = next[key];
    if (typeof text === "string") next[key] = fn(text);
  }
  return next;
}
function applyInlineEdits(after: SocialPost, before: SocialPost | null, remove: Set<string>, replacements: InlinePostMedia[]) {
  const media = [...(after.inlineMedia ?? [])];
  for (const next of replacements) {
    const index = media.findIndex((item) => item.id === next.id);
    if (index < 0) throw new EditorialError("unknown_media", `Remplacement impossible : ${next.id} n’existe pas.`);
    media[index] = next;
  }
  for (const id of remove) {
    if (!media.some((item) => item.id === id) && !(before?.inlineMedia ?? []).some((item) => item.id === id)) throw new EditorialError("unknown_media", `Suppression impossible : ${id} n’existe pas.`);
  }
  after.inlineMedia = media.filter((item) => !remove.has(item.id));
  if (remove.size) after.description = mapDescription(after.description, (html) => [...remove].reduce(stripMarker, html));
}
function validateNewMedia(next: SocialPost, before: SocialPost | null, explicit: { remove: Set<string>; replace: Set<string> }) {
  const old = new Set(before ? mediaUrls(before) : []);
  for (const value of mediaUrls(next).filter((u) => !old.has(u))) {
    const u = new URL(value);
    const host = u.hostname.toLowerCase();
    const mediaOrigin = process.env.R2_PUBLIC_URL ? new URL(process.env.R2_PUBLIC_URL).origin : "https://media.patrickroziel.com";
    const allowed = ["youtube.com", "www.youtube.com", "youtu.be", "www.youtube-nocookie.com", "vimeo.com", "www.vimeo.com", "player.vimeo.com", "x.com", "www.x.com", "twitter.com", "res.cloudinary.com"];
    const privateAsset=u.origin===editorialBase()&&/^\/api\/editorial\/assets\/[0-9a-f-]{36}\//.test(u.pathname);
    if (u.origin !== mediaOrigin && !allowed.includes(host)&&!privateAsset) throw new EditorialError("media_source", "Importer ce média avec editorial_import_url ou editorial_import_file avant de l’intégrer.");
    if (u.username || u.password) throw new EditorialError("media_source", "URL de média invalide.");
  }
  for (const id of explicit.remove) {
    if (explicit.replace.has(id)) throw new EditorialError("media_conflict", `Choisir soit la suppression, soit le remplacement de ${id}.`);
    if (!(before?.inlineMedia ?? []).some((item) => item.id === id)) throw new EditorialError("unknown_media", `Suppression impossible : ${id} n’existe pas.`);
  }
  for (const item of before?.inlineMedia ?? []) {
    if (explicit.remove.has(item.id)) {
      if (next.inlineMedia?.some((media) => media.id === item.id)) throw new EditorialError("media_not_removed", `Retirer ${item.id} de inlineMedia, puisqu’il est indiqué dans removeInlineMedia.`);
      continue;
    }
    const kept = next.inlineMedia?.find((media) => media.id === item.id);
    if (!kept) throw new EditorialError("media_preservation", `Conserver le média existant ${item.id}. Pour le supprimer, indiquer removeInlineMedia.`);
    if (stableJson(kept) !== stableJson(item) && !explicit.replace.has(item.id)) throw new EditorialError("media_preservation", `Conserver le média existant ${item.id}. Pour le remplacer, indiquer replaceInlineMedia.`);
  }
  const ids = new Set<string>();
  for (const media of next.inlineMedia ?? []) {
    if (ids.has(media.id)) throw new EditorialError("media_duplicate", "Identifiant de média répété.");
    ids.add(media.id);
  }
  for (const [locale, text] of Object.entries(typeof next.description === "string" ? { fr: next.description } : next.description)) {
    const previous = typeof before?.description === "string" ? before.description : before?.description?.[locale as "fr"] ?? "";
    for (const marker of previous.match(/\[\[MEDIA:[a-zA-Z0-9_-]{8,80}\]\]/g) ?? []) {
      const id = marker.slice("[[MEDIA:".length, -2);
      if (explicit.remove.has(id)) {
        if (text.includes(marker)) throw new EditorialError("media_marker_present", `Retirer le marqueur ${marker} du texte, puisque ce média est supprimé.`);
        continue;
      }
      if (!text.includes(marker)) throw new EditorialError("media_marker_missing", `Le texte doit conserver le marqueur ${marker} pour préserver l’intégration existante.`);
    }
    for (const [,id] of text.matchAll(/\[\[MEDIA:([a-zA-Z0-9_-]{8,80})\]\]/g)) {
      if (!ids.has(id)) throw new EditorialError("unknown_media", `Média absent : ${id}.`);
    }
  }
}

export function buildPost(data: PortfolioData, input: PrepareInput): { before: SocialPost | null; after: SocialPost } {
  const matches = data.socialPosts.filter((p) => p.id === input.id);
  if (matches.length > 1) throw new EditorialError("duplicate_id", "Plusieurs publications portent cet identifiant. Intervention requise.", 409);
  const before = matches[0] ?? null;
  if (input.operation === "create" && before) throw new EditorialError("already_exists", `Publication existante : ${before.id}. Utiliser update.`, 409);
  if (input.operation === "update" && !before) throw new EditorialError("not_found", "Publication introuvable. Aucune création automatique.", 404);
  if (before && (!input.expectedVersion || input.expectedVersion !== versionOf(before))) throw new EditorialError("version_conflict", "Publication modifiée depuis sa lecture. Relire editorial_get.", 409);
  if (before && input.section && input.section !== sectionOf(before)) throw new EditorialError("url_immutable", "La rubrique ne peut pas changer : conserver l’URL existante.");
  if (!before && (!input.section || !input.changes.title || !input.changes.description)) throw new EditorialError("incomplete", "Une création exige section, title et description.");
  for (const field of ["title", "subtitle", "articleSubtitle", "description", "noticeIntro", "noticeReply"] as const)
    if (input.changes[field] !== undefined) for (const text of values(input.changes[field])) validateRichText(text);
  for (const item of input.changes.inlineMedia ?? []) if (item.type === "text" && item.format === "rich") validateRichText(item.body);
const base: SocialPost = before ?? { id: input.id, universe: input.section === "scope" ? "air" : "notes", title: "", description: "", date: new Date().toISOString().slice(0,10), youtubeUrl: null, fileUrl: null, fileKind: null, fileName: null, tags: [], visible: false, order: Math.min(0, ...data.socialPosts.map((p) => p.order)) - 1 };
  const { removeInlineMedia: changeRemove, replaceInlineMedia: changeReplace, coverVideoUrl: rawCoverVideo, coverVideoName: rawCoverVideoName, ...contentChanges } = input.changes;
  let coverVideoUrl: string | null | undefined = rawCoverVideo;
  let coverVideoName: string | null | undefined = rawCoverVideoName;
  if (rawCoverVideo !== undefined) {
    const value = rawCoverVideo.trim();
    coverVideoUrl = value || null;
    if (!value) coverVideoName = null;
  }
  if (coverVideoName !== undefined && coverVideoName !== null) {
    const name = coverVideoName.trim().slice(0, 255);
    coverVideoName = name || null;
  }
  let after = { ...base, ...contentChanges, ...(coverVideoUrl !== undefined ? { coverVideoUrl } : {}), ...(coverVideoName !== undefined ? { coverVideoName } : {}) } as SocialPost;
  if(input.changes.explanatoryNotes)after.explanatoryNotes={...base.explanatoryNotes,...input.changes.explanatoryNotes};
  // A locale patch updates only supplied locales. Other translations remain byte-for-byte intact.
  for (const field of ["title", "subtitle", "articleSubtitle", "description", "noticeIntro", "noticeReply"] as const) {
    const value = input.changes[field];
    if (value !== undefined) after[field] = typeof value === "string" ? { ...(typeof base[field] === "string" ? {} : base[field]), fr: value } : { ...(typeof base[field] === "string" ? { fr: base[field] } : base[field]), ...value };
  }
  after=migrateReferenceExplanatoryNote(after);
  try { after = normalizeScopePlacement(after,before,data.scopeCatalog,data.socialPosts); }
  catch(error) {
    if(error instanceof ScopeValidationError)throw new EditorialError("scope_placement",error.message);
    throw error;
  }
  const categories: readonly string[] = after.universe === "air" ? AIR_CATEGORIES : NOTES_CATEGORIES;
  after.category ??= coercePostCategory(after);
  if (!categories.includes(after.category)) throw new EditorialError("category", "Catégorie incompatible avec cette rubrique.");
  if (input.status) { after.visible = input.status !== "draft"; after.contentHidden = input.status === "wip"; }
  for (const notes of Object.values(input.changes.explanatoryNotes??{})) for (const note of notes??[]) validateRichText(note.body);
  try { validateExplanatoryNotes(after); }
  catch(error) { throw new EditorialError("explanatory_notes",error instanceof Error?error.message:"Notes explicatives invalides."); }
  if (!getL(after.title).trim()) throw new EditorialError("title", "Titre requis.");
  if (after.coverVideoUrl) {
    if (!isCoverVideoUrl(after.coverVideoUrl)) throw new EditorialError("cover_video", "La couverture animée doit être un MP4 ou un WebM déjà hébergé sur media.patrickroziel.com.");
    if (after.coverSource === "wip" || !after.bookCoverUrl) throw new EditorialError("cover_video", "Une couverture animée exige une image fixe de secours.");
  }
  if (statusOf(after) === "published" && !getL(after.description).trim()) throw new EditorialError("body", "Texte requis pour une publication intégrale.");
  const bodyIdentity=(post:SocialPost)=>normalize(sanitizeHtml(getL(post.description),{allowedTags:[],allowedAttributes:{}}));
  const afterBody=bodyIdentity(after);
  const duplicate = data.socialPosts.find((p) => p.id !== after.id && sectionOf(p) === sectionOf(after) && (
    identity(p) === identity(after) ||
    (afterBody && bodyIdentity(p)===afterBody) ||
    (p.category==="Livre" && after.category==="Livre" && getL(p.subtitle).trim() && normalize(getL(p.subtitle))===normalize(getL(after.title)))
  ));
  if (duplicate) throw new EditorialError("duplicate_publication", `Publication déjà présente : ${duplicate.id}. Aucune duplication.`, 409);
  const remove = mediaIdSet(input.removeInlineMedia, changeRemove);
  const replacements = (input.replaceInlineMedia ?? []).map(toInlineReplacement);
  const replace = mediaIdSet(changeReplace, replacements.map((item) => item.id));
  applyInlineEdits(after, before, remove, replacements);
  validateNewMedia(after, before, { remove, replace });
  // Only an explicitly provided nonempty English value confirms this field.
  // French-only updates and unrelated edits must not validate stale translations.
  const explicitEnglish = (["title", "subtitle", "articleSubtitle", "description", "noticeIntro", "noticeReply"] as const).filter((field) => {
    const patch = input.changes[field];
    return typeof patch === "object" && !!patch.en?.trim();
  });
  try { after=applyArticleSeo(after,before,data.socialPosts,input.changes.seo); }
  catch(error) { if(error instanceof ArticleSeoError)throw new EditorialError("seo",error.message,422); throw error; }
  return { before, after:trackEnglishReviews(before,after,explicitEnglish) };
}
