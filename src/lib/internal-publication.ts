import { articleRoutes, legacyArticleRoutes, type ArticleRoutes } from "@/lib/seo-article-routes";
import { scopeViewForPath } from "@/lib/scope";
import {unprefix, languageUrl} from "@/lib/editions/urls";
import { getL } from "@/lib/i18n-content";
import type { MaybeLocalized } from "@/lib/i18n-content";
import type { Locale } from "@/i18n/locales";
import { isTeaserPost } from "@/lib/post-publication";
import { visibleCoverUrl } from "@/lib/post-publication";
import { shareExcerpt } from "@/lib/post-excerpt";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { safeImageSrc } from "@/lib/safe-href";
import { stripHtml } from "@/lib/sanitize-html";
import type { SocialPost } from "@/lib/types";

export const SITE_ORIGIN = "https://patrickroziel.com";

type TextResolver = (value: MaybeLocalized) => string;

const OWN_HOSTS = new Set(["patrickroziel.com", "www.patrickroziel.com", "localhost", "127.0.0.1"]);

export type InternalPublicationRef =
  | { kind: "notes" | "air"; id: string }
  | { kind: "ghost"; slug: string };

function cleanLine(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

/** Notes, Scope or a ghost page on this site. Other addresses stay external. */
export function internalPublicationRef(href: string,routes:ArticleRoutes=legacyArticleRoutes): InternalPublicationRef | null {
  const trimmed = href.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed, SITE_ORIGIN);
  } catch {
    return null;
  }
  const relative = trimmed.startsWith("/") && !trimmed.startsWith("//");
  const own = relative || OWN_HOSTS.has(url.hostname.toLowerCase());
  if (!own) return null;
  const ghost = unprefix(url.pathname,routes).match(/^\/g\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
  if (ghost?.[1]) return { kind: "ghost", slug: ghost[1] };
  const path=unprefix(url.pathname,routes);
  if(scopeViewForPath(path)||path.includes("/card-preview"))return null;
  const post = path.match(/^\/(notes|air)\/([A-Za-z0-9_-]{1,128})\/?$/);
  if (!post?.[1] || !post[2]) return null;
  return { kind: post[1] as "notes" | "air", id: post[2] };
}

export function canonicalPublicationUrl(ref: InternalPublicationRef,routes:ArticleRoutes=legacyArticleRoutes) {
  if (ref.kind === "ghost") return `${SITE_ORIGIN}/g/${ref.slug}`;
  return SITE_ORIGIN + languageUrl(`/${ref.kind}/${ref.id}`,"en",routes);
}

/** Source line. Scope and Notes stay brand names; Livre is the book, not a second graphic system. */
export function publicationSourceLabel(post: { id?: string; universe?: string | null; category?: string | null }) {
  if (post.universe === "air") return "Scope";
  if (coercePostCategory(post) === "Livre") return "Livre";
  return "Notes";
}

export function publicationReadLabel(locale: Locale, universe?: string | null) {
  const labels: Record<Locale, { notes: string; scope: string }> = {
    fr: { notes: "Lire la publication", scope: "Lire l’épisode" },
    en: { notes: "Read publication", scope: "Read episode" },
    pl: { notes: "Czytaj publikację", scope: "Czytaj odcinek" },
    es: { notes: "Leer la publicación", scope: "Leer episodio" },
  };
  return universe === "air" ? labels[locale].scope : labels[locale].notes;
}

export function previewFromPublication(
  post: SocialPost,
  locale: Locale = "fr",
  translate: TextResolver = (value) => getL(value, locale)
) {
  const title = cleanLine(stripHtml(translate(post.title))).slice(0, 180);
  const subtitle = [post.articleSubtitle, post.subtitle]
    .map((value) => cleanLine(stripHtml(translate(value))))
    .find(Boolean) ?? "";
  const excerpt = isTeaserPost(post) ? "" : shareExcerpt(translate(post.description), 28);
  const host = publicationSourceLabel(post);
  const kind = post.universe === "air" ? "air" : "notes";
  return {
    url: SITE_ORIGIN + languageUrl(`/${kind}/${post.id}`,"en",articleRoutes([post])),
    host,
    title: title || host,
    subtitle: subtitle.slice(0, 240),
    description: (subtitle || excerpt).slice(0, 240),
    // A card shows a real, explicitly assigned cover only. Inline photos and
    // video stills are article media, not substitutes for a missing cover.
    image: safeImageSrc(visibleCoverUrl(post) ?? "") ?? "",
    teaser: isTeaserPost(post),
    category: coercePostCategory(post),
    universe: kind as "notes" | "air",
  };
}

const READ_LINK_LABEL = /^(?:read|lire|leer|czytaj)\s+(?:(?:the|l['’])\s*)?(?:article|publication|episode(?:\s+\d+)?|art[iy]ku[lł]|publikacj[eę]|odcinek(?:\s+\d+)?)$/i;
// This older Scope layout has three plain paragraphs: series, short synopsis, read link.
const EPISODE_PREVIEW_MARKUP = /^\s*<p>[^<>]+<\/p>\s*<p>(?!\s*[«"“„])[^<>]{1,240}<\/p>\s*<p>\s*<a\b[^>]*>[^<>]+<\/a>\s*<\/p>\s*$/i;

function normalizedLine(value: string) {
  return cleanLine(stripHtml(value)).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
}

function labeledRemainder(line: string, label: string) {
  if (!label) return null;
  if (line === label) return "";
  if (!line.startsWith(label)) return null;
  const rest = line.slice(label.length);
  if (!rest) return "";
  if (!/^[\s—–\-:·.|/]+/.test(rest)) return null;
  return rest.replace(/^[\s—–\-:·.|/]+/, "").trim();
}

function seriesLineMatches(line: string, series: string, episode: string) {
  if (!series || !line.includes(series) || line.length > 200) return false;
  if (!/\b(?:scope|notes|livre|episode|serie|parcours)\b/.test(line)) return false;
  if (episode && /^\d+$/.test(episode)) {
    const numbers = [...line.matchAll(/\b(\d+)\b/g)].map((match) => match[1]);
    if (numbers.some((value) => value !== episode)) return false;
  }
  return true;
}

/**
 * A short text frame whose single link points at a public publication, when
 * the visible wording is the title, the subtitle, the description, a category
 * line, or an older title. Prose left around the link stays a text block.
 */
function compactPublicationReference(
  title: string,
  body: string,
  anchorText: string,
  post: SocialPost,
  locale: Locale,
  translate: TextResolver
): SocialPost | null {
  if (body.length > 1_200 || /<(?:blockquote|ul|ol|h[1-6]|img|table|pre|figure)\b/i.test(body)) return null;
  if ((body.match(/<(?:p|div|li)\b/gi)?.length ?? 0) > 4) return null;
  const plain = stripHtml(body);
  const label = cleanLine(stripHtml(anchorText));
  if (!plain || plain.length > 480 || !label || label.length > 360 || /^[«"“„]/.test(label)) return null;
  const outside = stripHtml(body.replace(/<a\b[^>]*>[\s\S]*?<\/a\s*>/i, " "));
  const outsideLines = outside.split(/\n+/).map(normalizedLine).filter(Boolean);
  if (outside.length > 360 || outsideLines.length > 3) return null;
  if (!outsideLines.length) return post;

  const preview = previewFromPublication(post, locale, translate);
  const titleLine = normalizedLine(translate(post.title));
  const subtitleLines = [post.articleSubtitle, post.subtitle]
    .map((value) => normalizedLine(translate(value))).filter(Boolean);
  const descriptionLine = normalizedLine(translate(post.description));
  const previewDescription = normalizedLine(preview.description);
  const category = normalizedLine(preview.category);
  const host = normalizedLine(preview.host);
  const series = normalizedLine(translate(post.subtitle));
  const episode = normalizedLine(post.episode ?? "").replace(/^episode\s+/, "");
  const role = (line: string) => {
    if (titleLine && line === titleLine) return "title";
    if (subtitleLines.includes(line) || line === descriptionLine || (previewDescription && line === previewDescription)) return "subtitle";
    if ((category && line === category) || (host && line === host)) return "source";
    for (const name of [category, host, "scope", "notes", "livre"]) {
      const rest = labeledRemainder(line, name);
      if (rest == null) continue;
      if (!rest) return "source";
      if (rest === titleLine || subtitleLines.includes(rest) || rest === descriptionLine || rest === previewDescription || (series && rest === series)) {
        return rest === titleLine ? "title" : "subtitle";
      }
      if (series && seriesLineMatches(line, series, episode)) return "series";
      return "";
    }
    if (series && seriesLineMatches(line, series, episode)) return "series";
    return "";
  };
  const roles = outsideLines.map(role);
  if (roles.some((item) => !item)) return null;
  const anchorRole = role(normalizedLine(label));
  const titleMatches = Boolean(titleLine && normalizedLine(title) === titleLine);
  if (titleMatches || anchorRole === "title" || anchorRole === "subtitle" || anchorRole === "series" ||
      roles.some((item) => item === "title" || item === "subtitle" || item === "series")) return post;
  if (roles.every((item) => item === "source") && label.length <= 180 && !/[.!?].+[.!?]/.test(label)) return post;
  return null;
}

/**
 * A legacy text frame that points at one public publication. Read-CTA frames
 * still need their title, series and category lines. A compact frame can
 * instead carry the title, subtitle, description, category or an older title
 * as the link itself. Quotes, prose and real text blocks stay untouched.
 */
export function legacyInternalPublicationPost(
  title: string,
  body: string,
  posts: SocialPost[],
  locale: Locale = "fr",
  translate: TextResolver = (value) => getL(value, locale)
): SocialPost | null {
  if (!body || body.length > 12_000) return null;
  const anchors = [...body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)];
  if (anchors.length !== 1) return null;
  const href = anchors[0]?.[1]?.match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2];
  const ref = href ? internalPublicationRef(href,articleRoutes(posts)) : null;
  if (!ref || ref.kind === "ghost") return null;
  const post = posts.find((item) => item.id === ref.id && item.visible !== false && !isTeaserPost(item) &&
    (ref.kind === "air" ? item.universe === "air" : item.universe !== "air"));
  if (!post) return null;

  const anchorText = anchors[0]?.[2] ?? "";
  const cta = normalizedLine(anchorText);
  if (!READ_LINK_LABEL.test(cta)) {
    return compactPublicationReference(title, body, anchorText, post, locale, translate);
  }

  const lines = stripHtml(body).split(/\n+/).map(normalizedLine).filter(Boolean);
  if (!lines.length || lines.length > 5 || lines[lines.length - 1] !== cta) return null;
  const contentLines = lines.slice(0, -1);
  const preview = previewFromPublication(post, locale, translate);
  const titleLine = normalizedLine(translate(post.title));
  const separateTitleMatches = Boolean(titleLine && normalizedLine(title) === titleLine);
  const series = normalizedLine(translate(post.subtitle));
  const episode = normalizedLine(post.episode ?? "").replace(/^episode\s+/, "");
  // An author-written synopsis can differ from the linked article's subtitle.
  // In that case require the exact title, series and numbered episode in both
  // the source line and the read link, in the standalone legacy card format.
  if (ref.kind === "air" && separateTitleMatches && series && /^\d+$/.test(episode)
      && contentLines[0] === `scope — ${series} — episode ${episode}`
      && cta.match(/\bepisode (\d+)$/)?.[1] === episode && EPISODE_PREVIEW_MARKUP.test(body)) {
    return post;
  }
  const subtitleLines = [post.articleSubtitle, post.subtitle]
    .map((value) => normalizedLine(translate(value))).filter(Boolean);
  const descriptionLine = normalizedLine(translate(post.description));
  const recognized = contentLines.map((line) => {
    if (line === titleLine) return "title";
    if (subtitleLines.includes(line) || line === descriptionLine || line === normalizedLine(preview.description)) return "description";
    if (series && line.includes(series) && (line.includes("scope") || line.includes("episode") || line.includes("serie"))) return "series";
    if ((line.startsWith("scope") || line.startsWith("notes")) &&
        (line.includes(normalizedLine(preview.category)) || line.includes("episode") || line.includes("parcours"))) return "source";
    const category = normalizedLine(preview.category);
    if (line === category || line.startsWith(`${category} `) || line === normalizedLine(preview.host)) return "source";
    return "unknown";
  });
  // Notes legacy blocks often put the category and its summary in the same
  // paragraph. That line is correctly classified as the summary above, while
  // still providing the independent category evidence needed for a safe match.
  const category = normalizedLine(preview.category);
  const hasSource = recognized.includes("source") || recognized.includes("series") || contentLines.some((line) =>
    line === category || line.startsWith(`${category} `) || line === normalizedLine(preview.host) ||
    ((line.startsWith("scope") || line.startsWith("notes")) &&
      (line.includes(category) || line.includes("episode") || line.includes("parcours")))
  );
  return (recognized.includes("title") || separateTitleMatches) &&
    hasSource &&
    !recognized.includes("unknown") ? post : null;
}
