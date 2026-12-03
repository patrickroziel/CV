import { getL } from "@/lib/i18n-content";
import { getNoteSharePhoto } from "@/lib/notes-preview-image";
import { isTeaserPost } from "@/lib/post-publication";
import { shareExcerpt } from "@/lib/post-excerpt";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { stripHtml } from "@/lib/sanitize-html";
import type { SocialPost } from "@/lib/types";

export const SITE_ORIGIN = "https://patrickroziel.com";

const OWN_HOSTS = new Set(["patrickroziel.com", "www.patrickroziel.com", "localhost", "127.0.0.1"]);

export type InternalPublicationRef =
  | { kind: "notes" | "air"; id: string }
  | { kind: "ghost"; slug: string };

function cleanLine(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

/** Notes, Scope or a ghost page on this site. Other addresses stay external. */
export function internalPublicationRef(href: string): InternalPublicationRef | null {
  const trimmed = href.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed, SITE_ORIGIN);
  } catch {
    return null;
  }
  const own = trimmed.startsWith("/") || OWN_HOSTS.has(url.hostname.toLowerCase());
  if (!own) return null;
  const ghost = url.pathname.match(/^\/g\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
  if (ghost?.[1]) return { kind: "ghost", slug: ghost[1] };
  const post = url.pathname.match(/^\/(notes|air)\/([A-Za-z0-9_-]{8,128})\/?$/);
  if (!post?.[1] || !post[2]) return null;
  return { kind: post[1] as "notes" | "air", id: post[2] };
}

export function canonicalPublicationUrl(ref: InternalPublicationRef) {
  if (ref.kind === "ghost") return `${SITE_ORIGIN}/g/${ref.slug}`;
  return `${SITE_ORIGIN}/${ref.kind}/${ref.id}`;
}

/** Source line. Scope and Notes stay brand names; Livre is the book, not a second graphic system. */
export function publicationSourceLabel(post: { id?: string; universe?: string | null; category?: string | null }) {
  if (post.universe === "air") return "Scope";
  if (coercePostCategory(post) === "Livre") return "Livre";
  return "Notes";
}

export function previewFromPublication(post: SocialPost) {
  const title = cleanLine(stripHtml(getL(post.title, "fr"))).slice(0, 180);
  const subtitle = [post.articleSubtitle, post.subtitle]
    .map((value) => cleanLine(stripHtml(getL(value, "fr"))))
    .find(Boolean) ?? "";
  const excerpt = isTeaserPost(post) ? "" : shareExcerpt(getL(post.description, "fr"), 28);
  const host = publicationSourceLabel(post);
  const kind = post.universe === "air" ? "air" : "notes";
  return {
    url: `${SITE_ORIGIN}/${kind}/${post.id}`,
    host,
    title: title || host,
    description: (subtitle || excerpt).slice(0, 240),
    image: getNoteSharePhoto(post) ?? "",
    teaser: isTeaserPost(post),
  };
}
