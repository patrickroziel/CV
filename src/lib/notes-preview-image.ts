import type { SocialPost } from "@/lib/types";
import { isVideoFileUrl } from "@/lib/cover-motion";
import { isTeaserPost, isWipCover } from "@/lib/post-publication";

function readableMediaUrl(raw: string): string | null {
  try {
    // The sandbox rewrites approved URLs after SSR. Resolve only its exact private media proxy.
    if (/^\/sandbox-media00000000000\/api\/editorial\/assets\/[a-f0-9-]{36}\/[\w.-]{1,160}(?:\?coverWidth=\d+)?$/.test(raw))
      return isVideoFileUrl(raw) ? null : raw;
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    if (isVideoFileUrl(url.toString())) return null;
    const host = url.hostname;
    const onBlob = host === "blob.vercel-storage.com" || host.endsWith(".blob.vercel-storage.com");
    if (onBlob) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Every usable cover, first choice first. Blob addresses go through the site. */
export function getNoteSharePhotos(post: SocialPost, locale?: "fr" | "en" | "pl" | "es"): string[] {
  if (isWipCover(post)) return [];
  if (isTeaserPost(post) || post.coverSource === "web" || post.coverSource === "cloudflare") {
    const readable = typeof post.bookCoverUrl === "string" ? readableMediaUrl(post.bookCoverUrl) : null;
    return readable ? [readable] : [];
  }
  const urls: unknown[] = [post.bookCoverUrl];
  if (post.featuredEmbed?.type === "image") urls.push(post.featuredEmbed.url);
  if (post.fileKind === "image") urls.push(post.fileUrl);
  for (const item of post.inlineMedia ?? []) {
    if (locale && "locale" in item && item.locale && item.locale !== locale) continue;
    if (item.type === "image") urls.push(item.url);
    if (item.type === "carousel") urls.push(...item.items.filter(x => x.type === "image" && (!locale || !x.locale || x.locale === locale)).map(x => x.url));
  }
  const found: string[] = [];
  for (const raw of urls) {
    if (typeof raw !== "string") continue;
    const readable = readableMediaUrl(raw);
    if (readable && !found.includes(readable)) found.push(readable);
  }
  return found;
}

/** Public visual source, matching the Notes share-card preference. */
export function getNoteSharePhoto(post: SocialPost): string | null {
  return getNoteSharePhotos(post)[0] ?? null;
}
