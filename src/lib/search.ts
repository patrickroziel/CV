import { articleRoutes } from "@/lib/seo-article-routes";
import { languageUrl } from "@/lib/editions/urls";
import { parseDocument } from "htmlparser2";
import type { PortfolioData, Translatable, NavItemId } from "@/lib/types";
import { concealHiddenPost } from "@/lib/post-publication";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { getScopeCatalog, scopeCollectionOf } from "@/lib/scope";
import { collectLightCards } from "@/lib/lights";
import { normalizeInlinePostMedia } from "@/lib/post-inline-media";
import { internalPublicationRef } from "@/lib/internal-publication";
import type { EnglishPost } from "@/lib/editions/content";

export const searchUniverses = ["notes", "air", "work", "lights"] as const;
export type SearchUniverse = typeof searchUniverses[number];
export type SearchFilter = "all" | SearchUniverse;
type Field = { text: string; weight: number };
export type SearchEntry = { id: string; universe: SearchUniverse; href: string; title: string; fields: Field[] };
export type SearchResult = Pick<SearchEntry, "id" | "universe" | "href" | "title"> & { excerpt: string };

type HtmlNode = { type: string; name?: string; data?: string; attribs?: Record<string, string>; children?: HtmlNode[] };
function hidden(node: HtmlNode) {
  const a = node.attribs ?? {};
  return ["script", "style", "template", "noscript", "iframe", "object"].includes(node.name ?? "") ||
    Object.hasOwn(a, "hidden") || Object.hasOwn(a, "inert") || a["aria-hidden"] === "true" ||
    /(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test(a.style ?? "") ||
    /(?:^|\s)(?:hidden|invisible|sr-only|ghost-link-card|rich-link-card)(?:\s|$)/.test(a.class ?? "");
}
function textNodes(node: HtmlNode): string {
  if (hidden(node)) return "";
  if (node.type === "text") return node.data ?? "";
  if (node.name === "a" && internalPublicationRef(node.attribs?.href ?? "")) return "";
  return (node.children ?? []).map(textNodes).join(" ");
}
export function plainText(value: string) {
  return textNodes(parseDocument(value) as unknown as HtmlNode).replace(/\[\[(?:MEDIA|NOTE):[a-zA-Z0-9_-]{8,80}\]\]/g, " ").replace(/\s+/g, " ").trim();
}
// Legacy rich text frames can be replaced at runtime by a publication card.
 // Exclude the whole frame if it refers to an internal post or a Ghost Page;
 // never index its stored (potentially stale) synopsis.
function containsInternalLink(node: HtmlNode): boolean {
  return (node.name === "a" && Boolean(internalPublicationRef(node.attribs?.href ?? ""))) ||
    (node.children ?? []).some(containsInternalLink);
}
function local(value: Translatable | undefined | null, locale: string) {
  if (typeof value === "string") return value;
  if (!value) return "";
  const key = locale === "fr" ? "fr" : locale === "pl" ? "pl" : locale === "es" ? "es" : "en";
  return value[key] || "";
}
function slug(id: string) { return encodeURIComponent(id); }

export function buildPublicSearchIndex(data: PortfolioData, locale: string): SearchEntry[] {
  if (data.comingSoon?.enabled) return [];
  const out: SearchEntry[] = [];
  const t = (value: Translatable | undefined | null) => local(value, locale);
  const section = (id: NavItemId) => data.nav?.[id]?.visible !== false;
  const add = (universe: SearchUniverse, id: string, href: string, title: string, fields: [string | undefined | null, number][]) => {
    const clean = plainText(title);
    if (!clean) return;
    const searchFields = [[title, 100] as [string, number], ...fields].flatMap(([value, weight]) => {
      const text = value ? plainText(value) : "";
      return text ? [{ text, weight }] : [];
    });
    out.push({ universe, id: universe + ":" + id, href, title: clean, fields: searchFields });
  };
  const posts = (data.socialPosts ?? []).filter(post => post.visible !== false).map(post => concealHiddenPost(post)) as EnglishPost[];
  const catalog = getScopeCatalog(data.scopeCatalog);
  const routes=articleRoutes(posts);
  for (const post of posts) {
    const universe = post.universe === "air" ? "air" : "notes";
    const teaser = post.contentHidden === true;
    const pending = post.editionState === "pending";
    const fields: [string | undefined | null, number][] = [[t(post.subtitle), 80], [t(post.articleSubtitle), 80]];
    if (!teaser) {
      fields.push([(post.tags ?? []).join(" "), 70], [coercePostCategory(post), 60]);
      const collection = catalog.collections.find(c => c.id === scopeCollectionOf(post));
      if (collection) fields.push([t(collection.title), 60]);
      if (!pending) {
        const body = t(post.description);
        fields.push([body, 30]);
        // Part titles are found only in visible HTML, not administrative drafts.
        const doc = parseDocument(body) as unknown as HtmlNode;
        const headings = (node: HtmlNode): string[] => hidden(node) ? [] :
          node.name === "h2" || node.name === "h3" ? [textNodes(node)] : (node.children ?? []).flatMap(headings);
        for (const heading of headings(doc)) fields.push([heading, 50]);
        for (const media of normalizeInlinePostMedia(post.inlineMedia)) {
          if (media.type === "text") {
            if (media.format === "rich" && containsInternalLink(parseDocument(media.body) as unknown as HtmlNode)) continue;
            fields.push([media.title, 50], [media.body, 30]);
          } else if (media.type === "carousel") fields.push([media.title, 50]);
          else if (media.type === "image") fields.push([t(media.caption), 30], [media.alt, 30], [media.credit, 30]);
        }
      }
    }
    add(universe, post.id, languageUrl("/" + (universe === "air" ? "scope" : universe) + "/" + slug(post.id), locale,routes), t(post.title), fields);
  }
  // Index only collections that actually contain a public publication.
  for (const collection of catalog.collections) {
    if (!posts.some(post => post.universe === "air" && scopeCollectionOf(post) === collection.id)) continue;
    add("air", "collection:" + collection.id, "/scope/collections/" + slug(collection.id), t(collection.title),
      [[t(collection.subtitle), 80], [t(collection.description), 30]]);
  }
  if (section("experience")) for (const item of data.experiences ?? [])
    add("work", "experience:" + item.id, "/work#experience-" + slug(item.id), t(item.role),
      [[t(item.company), 80], [t(item.location), 60], [(item.technologies ?? []).join(" "), 70], [t(item.description), 30]]);
  if (section("projects")) for (const item of data.projects ?? [])
    add("work", "project:" + item.id, "/projets/" + slug(item.id), t(item.title),
      [[(item.tags ?? []).join(" "), 70], [t(item.description), 30], [t(item.longDescription), 30]]);
  if (section("skills")) for (const item of data.skills ?? [])
    add("work", "skill:" + item.id, "/work#skills", t(item.name), [[t(item.category), 60], [t(item.description), 30]]);
  if (section("education")) for (const item of data.education ?? [])
    add("work", "education:" + item.id, "/work#education", t(item.degree), [[t(item.school), 80], [item.year, 30], [t(item.detail), 30]]);
  // Prefer original publications if an own Lights card repeats their media.
  const sourceMedia = new Set(collectLightCards({
    posts: posts.filter(post => !post.contentHidden && post.editionState !== "pending"),
    projects: section("projects") ? data.projects ?? [] : [],
    titleOf: (value, fallback) => t(value) || fallback, includeHidden: false
  }).flatMap(card => card.mediaUrl ? [card.mediaUrl] : []));
  // Own Lights posts only: syndicated media are already represented by their original entries.
  for (const card of collectLightCards({
    posts: [], projects: [], notes: (data.lightNotes ?? []).filter(note => note.visible !== false),
    titleOf: (value, fallback) => t(value) || fallback, includeHidden: false
  })) {
    if (!card.ownId || (card.mediaUrl && sourceMedia.has(card.mediaUrl))) continue;
    const title = card.author || card.text || card.kind;
    add("lights", card.ownId, "/lights/" + slug(card.ownId), title, [[card.text, 80], [card.author, 70], [card.quoteSource, 60]]);
  }
  return out;
}

export function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/(\p{Script=Latin})\p{M}+/gu, "$1").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();
}
function tokens(value: string) { return normalizeSearch(value).split(/\s+/).filter(Boolean); }
function matchToken(query: string, words: string[]) {
  if (words.includes(query)) return 1;
  if (/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Thai}/u.test(query) && query.length >= 2 && words.some(word => word.includes(query))) return 1;
  if (query.length >= 4 && words.some(word => word === query + "s" || word + "s" === query || word === query + "es" || word + "es" === query)) return .9;
  return query.length >= 4 && words.some(word => word.startsWith(query)) ? .65 : 0;
}
function excerpt(value: string, terms: string[]) {
  const words = value.split(/\s+/);
  const hit = words.findIndex(word => terms.some(term => matchToken(term, tokens(word)) > 0));
  const start = Math.max(0, hit - 9);
  const snippet = words.slice(start, start + 35).join(" ").slice(0, 240);
  return (start ? "…" : "") + snippet + (start + 35 < words.length || snippet.length === 240 ? "…" : "");
}
export function rankSearch(index: SearchEntry[], query: string, filter: SearchFilter = "all", limit = 30): SearchResult[] {
  const phrase = normalizeSearch(query);
  const terms = [...new Set(tokens(query))].slice(0, 12);
  if (!terms.length) return [];
  return index.flatMap(entry => {
    if (filter !== "all" && entry.universe !== filter) return [];
    const fields = entry.fields.map(field => ({ ...field, words: tokens(field.text), normalized: normalizeSearch(field.text) }));
    const scores = terms.map(term => Math.max(0, ...fields.map(field => field.weight * matchToken(term, field.words))));
    if (scores.some(score => !score)) return [];
    const phraseBonus = Math.max(0, ...fields.map(field => field.normalized.includes(phrase) ? field.weight * .3 : 0));
    const score = scores.reduce((sum, n) => sum + n, 0) + phraseBonus;
    const relevant = fields.filter(field => field.weight < 100).sort((a, b) => {
      const relevance = (f: typeof a) => terms.reduce((sum, term) => sum + matchToken(term, f.words), 0);
      return relevance(b) - relevance(a) || b.weight - a.weight;
    })[0];
    return [{ score, result: { id: entry.id, universe: entry.universe, href: entry.href, title: entry.title, excerpt: excerpt(relevant?.text || entry.title, terms) } }];
  }).sort((a, b) => b.score - a.score || a.result.id.localeCompare(b.result.id)).slice(0, limit).map(row => row.result);
}

/** Translate only already-public fields, using exact cached text matches. */
export function applyCachedSearchTranslations(index: SearchEntry[], translations: ReadonlyMap<string, string>) {
  return index.map(entry => {
    const fields = entry.fields.flatMap(field => {
      const translated = translations.get(field.text);
      return translated ? [field, { ...field, text: plainText(translated) }] : [field];
    });
    return { ...entry, title: plainText(translations.get(entry.title) || entry.title), fields };
  });
}
