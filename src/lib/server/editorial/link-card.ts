import "server-only";
import { articleRoutes, legacyArticleRoutes, type ArticleRoutes } from "@/lib/seo-article-routes";
import { internalPublicationRef, publicationReadLabel } from "@/lib/internal-publication";
import { stripHtml } from "@/lib/sanitize-html";
import type { SocialPost } from "@/lib/types";
import { assertEnabled, EditorialError, requireScope, type Principal } from "./config";
import { validateRichText } from "./model";
import { storeVerifiedPublicImage } from "./import-url";
import { isPublicPreviewHost, resolveLinkPreview, type PreviewIo } from "@/lib/server/link-preview";

const MAX = 4 * 1024 * 1024;
const escapeText = (value: string) => value.replace(/[&<>"']/g, (c) => c === "&" ? "&" + "amp;" : c === "<" ? "&" + "lt;" : c === ">" ? "&" + "gt;" : c === '"' ? "&" + "quot;" : "&" + "#39;");
export function linkCardHtml(input: { url: string; host: string; title: string; description?: string; image?: string; ghost?: boolean; category?: string; action?: string }) {
  const image = input.image ? `<img class="rich-link-card-img" src="${escapeText(input.image)}" alt="">` : "";
  const description = input.description?.trim() ? `<span class="rich-link-card-desc">${escapeText(input.description.trim().slice(0, 240))}</span>` : "";
  const classes = input.ghost ? "rich-link-card ghost-link-card" : "rich-link-card";
  const category = input.category?.trim() ? `<span class="rich-link-card-category">${escapeText(input.category.trim().slice(0, 80))}</span>` : "";
  const eyebrow = `<span class="rich-link-card-eyebrow"><span class="rich-link-card-host">${escapeText(input.host.slice(0, 80))}</span>${category}</span>`;
  const action = input.action?.trim() ? `<span class="rich-link-card-action">${escapeText(input.action.trim().slice(0, 80))}</span>` : "";
  return `<blockquote class="${classes}" contenteditable="false"><a href="${escapeText(input.url)}" target="_blank" rel="noopener noreferrer">${image}<span class="rich-link-card-copy">${eyebrow}<span class="rich-link-card-title">${escapeText(input.title.slice(0, 180))}</span>${description}${action}</span></a></blockquote>`;
}
async function hostedImage(raw: string, io: PreviewIo & { publish?: (bytes: Uint8Array) => Promise<string> }) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password) return "";
  if (url.hostname === "media.patrickroziel.com") return url.toString();
  const request = io.fetch ?? fetch;
  let current = url;
  for (let hop = 0; hop < 4; hop += 1) {
    if (!(await isPublicPreviewHost(current.hostname, io.lookup))) return "";
    const response = await request(current, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return "";
      const next = new URL(location, current);
      if (next.protocol !== "https:") return "";
      current = next;
      continue;
    }
    if (!response.ok || !response.body || Number(response.headers.get("content-length") ?? 0) > MAX) return "";
    const chunks: Uint8Array[] = []; let size = 0; const reader = response.body.getReader();
    try {
      for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > MAX) return ""; chunks.push(value); }
    } finally { reader.releaseLock(); }
    try { return await storeVerifiedPublicImage(Buffer.concat(chunks), io.publish ? async (input) => io.publish!(input.bytes) : undefined); }
    catch { return ""; }
  }
  return "";
}
function ownCover(image: string) {
  try {
    const url = new URL(image);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:" && !url.username && (host === "media.patrickroziel.com" || host === "patrickroziel.com" || host === "www.patrickroziel.com");
  } catch { return false; }
}
export async function editorialLinkPreview(principal: Principal, input: { url: string }, io: PreviewIo & { publish?: (bytes: Uint8Array) => Promise<string> } = {}) {
  assertEnabled(); requireScope(principal, "editorial:read"); requireScope(principal, "editorial:media");
  const result = await resolveLinkPreview(input.url, { ...io, httpsOnly: true });
  if (!result.ok) throw new EditorialError("link_preview", result.error, result.status);
  const internal = Boolean(result.preview.universe);
  const image = !result.preview.image ? "" : internal && ownCover(result.preview.image) ? result.preview.image : await hostedImage(result.preview.image, io);
  const html = linkCardHtml({
    ...result.preview,
    image,
    category: result.preview.category,
    action: result.preview.ghost ? undefined : publicationReadLabel("fr", result.preview.universe),
  });
  validateRichText(html);
  return { ...result.preview, image, html, imageDisplayed: Boolean(image), instruction: "Pour l’insérer sans réécrire l’article, rappeler cet outil avec id, expectedVersion et afterParagraph. Sinon, copier html tel quel. Ne pas réécrire les balises." };
}

function canonicalKey(href: string,routes:ArticleRoutes=legacyArticleRoutes) {
  const ref=internalPublicationRef(href,routes);
  if(ref&&ref.kind!=="ghost")return `patrickroziel.com/${ref.kind}/${ref.id}`;
  try {
    const url = new URL(href, "https://patrickroziel.com");
    return `${url.hostname.toLowerCase().replace(/^www\./, "")}${url.pathname.replace(/\/+$/, "") || "/"}`;
  } catch { return href.trim().toLowerCase(); }
}
function plainText(value: string) {
  return stripHtml(value).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}
function paragraphSpans(html: string) {
  const spans: { start: number; end: number; text: string }[] = [];
  for (const match of html.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/gi)) {
    const text = plainText(match[0]);
    if (text) spans.push({ start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, text });
  }
  return spans;
}
function locateParagraph(spans: { start: number; end: number; text: string }[], anchor: string) {
  const wanted = plainText(anchor);
  if (wanted.length < 12) throw new EditorialError("link_card_anchor", "Le paragraphe précédent est trop court pour être identifié. Aucun texte n’a été modifié.");
  const exact = spans.filter((span) => span.text === wanted);
  const found = exact.length ? exact : wanted.length >= 48 ? spans.filter((span) => span.text.includes(wanted)) : [];
  if (found.length !== 1) throw new EditorialError("link_card_anchor", found.length ? "Plusieurs paragraphes correspondent. Donner un extrait plus précis. Aucun texte n’a été modifié." : "Paragraphe précédent introuvable. Aucun texte n’a été modifié.");
  return found[0]!;
}

/** Insert canonical cards after the named paragraphs. Every other byte stays as stored. */
export function placeLinkCards(html: string, anchors: string[], cards: { url: string; html: string }[],routes:ArticleRoutes=legacyArticleRoutes) {
  if (anchors.length !== cards.length) throw new EditorialError("link_card_anchor", "Chaque URL doit avoir le paragraphe qui la précède.");
  const existing = new Set([...html.matchAll(/href\s*=\s*(["'])([^"']+)\1/gi)].map((match) => canonicalKey(match[2] ?? "",routes)));
  const seen = new Set<string>();
  const spans = paragraphSpans(html);
  const placements: { end: number; html: string; index: number }[] = [];
  cards.forEach((card, index) => {
    const key = canonicalKey(card.url,routes);
    if (seen.has(key) || existing.has(key)) throw new EditorialError("duplicate_reference", "Cette publication est déjà référencée. Aucun texte n’a été modifié.", 409);
    seen.add(key);
    const span = locateParagraph(spans, anchors[index] ?? "");
    placements.push({ end: span.end, html: card.html, index });
  });
  placements.sort((a, b) => b.end - a.end || b.index - a.index);
  let next = html;
  for (const item of placements) next = next.slice(0, item.end) + item.html + next.slice(item.end);
  return next;
}

type CardStore = {
  current: () => Promise<{ value: { data: { socialPosts: SocialPost[] } } }>;
  prepare: (principal: Principal, input: { operation: "update"; id: string; expectedVersion: string; changes: { description: { fr: string } } }) => Promise<{ planId: string; contentSha256: string; mediaPreserved?: boolean; [key: string]: unknown }>;
};
function frenchDescription(post: SocialPost) {
  const value = post.description;
  if (typeof value === "string") return value;
  return value?.fr ?? "";
}
export async function prepareLinkCardInsertion(
  principal: Principal,
  input: { id: string; expectedVersion: string; urls: string[]; afterParagraph: string },
  service: CardStore,
  io: PreviewIo = {}
) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.id)) throw new EditorialError("invalid_id", "id doit être un UUID.", 400);
  if (!/^[a-f0-9]{64}$/.test(input.expectedVersion)) throw new EditorialError("version_conflict", "expectedVersion est la version renvoyée par editorial_get.", 409);
  if (!input.urls.length || input.urls.length > 8) throw new EditorialError("link_preview", "Indiquer entre une et huit URL.", 400);
  const anchors = input.afterParagraph.split(/^\s*---\s*$/m).map((item) => item.trim()).filter(Boolean);
  if (anchors.length !== input.urls.length) throw new EditorialError("link_card_anchor", "Chaque URL doit avoir le paragraphe qui la précède, séparé par une ligne ---.", 400);
  const current = await service.current();
  const post = current.value.data.socialPosts.find((item) => item.id === input.id);
  if (!post) throw new EditorialError("not_found", "Publication introuvable.", 404);
  const html = frenchDescription(post);
  if (!html.trim()) throw new EditorialError("body", "Texte français introuvable. Aucun texte n’a été modifié.");
  const routes=articleRoutes(current.value.data.socialPosts);
  const readPost = async (id: string) => current.value.data.socialPosts.find((item) => item.id === id) ?? null;
  const cards = [];
  for (const url of input.urls) {
    const card = await editorialLinkPreview(principal, { url }, { ...io, readPost, routes });
    if (canonicalKey(card.url,routes).endsWith(`/${input.id}`)) throw new EditorialError("duplicate_reference", "Une publication ne peut pas se référencer elle-même.", 409);
    cards.push(card);
  }
  const next = placeLinkCards(html, anchors, cards.map((card) => ({ url: card.url, html: card.html })),routes);
  const plan = await service.prepare(principal, { operation: "update", id: input.id, expectedVersion: input.expectedVersion, changes: { description: { fr: next } } });
  return {
    ...plan,
    cards: cards.map(({ html: _html, instruction: _instruction, ...card }) => card),
    instruction: "Appeler editorial_commit avec ce planId, ce contentSha256 et un requestId stable. Ne pas renvoyer le HTML.",
  };
}
