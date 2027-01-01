import type { InlinePostMedia } from "@/lib/types";
import { normalizeFeaturedEmbed, protectedEditorialAssetPath } from "@/lib/featured-embed";
import type { MediaItem, MediaItemType } from "@/lib/types";
import { isR2Url } from "@/lib/blob-upload";

/** In-band markers survive rich-text sanitization and JSON export/import. */
export function mediaMarker(id: string) { return `[[MEDIA:${id}]]`; }
export const INLINE_MEDIA_ID = /^[a-zA-Z0-9_-]{8,80}$/;
const MAX_CAROUSEL_ITEMS = 24;

/** Limit gallery URLs to supported kinds and the same media sources as Work. */
export function normalizeInlineCarouselItems(value: unknown): MediaItem[] {
  if (!Array.isArray(value)) return [];
  const unique = new Set<string>();
  const items: MediaItem[] = [];
  for (const raw of value.slice(0, MAX_CAROUSEL_ITEMS)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (typeof item.id !== "string" || !INLINE_MEDIA_ID.test(item.id) || unique.has(item.id)) continue;
    const type = item.type;
    let url: string | null = null;
    if (type === "image" || type === "youtube" || type === "x") {
      url = normalizeFeaturedEmbed(item)?.url ?? null;
    } else if (type === "file" && typeof item.url === "string") {
      url=protectedEditorialAssetPath(item.url);
      if(!url)try {
        const parsed = new URL(item.url);
        const host = parsed.hostname.toLowerCase();
        if (parsed.protocol === "https:" && !parsed.username && !parsed.password &&
            (host.endsWith(".public.blob.vercel-storage.com") ||
              host === "res.cloudinary.com" || isR2Url(item.url) || ((host === "patrickroziel.com" || host.endsWith(".vercel.app")) && /^\/api\/editorial\/assets\/[0-9a-f-]{36}\//.test(parsed.pathname)))) {
          url = parsed.toString();
        }
      } catch { /* invalid URL */ }
    }
    if (!url) continue;
    const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : undefined;
    const caption = text(item.caption, 300);
    const alt = text(item.alt, 300), credit = text(item.credit, 300), license = text(item.license, 120);
    items.push({
      id: item.id,
      type: type as MediaItemType,
      url,
      ...(item.locale === "fr" || item.locale === "en" || item.locale === "pl" || item.locale === "es" ? { locale: item.locale } : {}),
      ...(caption ? { caption } : {}),
      ...(alt ? { alt } : {}),
      ...(credit ? { credit } : {}),
      ...(license ? { license } : {}),
    });
    unique.add(item.id);
  }
  return items;
}
export function normalizeInlinePostMedia(value: unknown): InlinePostMedia[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: InlinePostMedia[] = [];
  for (const raw of value.slice(0, 50)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const id = item.id;
    if (typeof id !== "string" || !INLINE_MEDIA_ID.test(id) || seen.has(id)) continue;
    if (item.type === "carousel") {
      const entries = normalizeInlineCarouselItems(item.items);
      if (!entries.length) continue;
      result.push({
        id, type: "carousel",
        title: typeof item.title === "string" ? item.title.trim().slice(0, 160) : "",
        items: entries,
      });
      seen.add(id);
      continue;
    }
    if (item.type === "text") {
      // Store text, not HTML: React renders it escaped and preserves line breaks.
      const title = typeof item.title === "string" ? item.title.trim().slice(0, 160) : "";
      const body = typeof item.body === "string"
        ? item.body.replace(/\r\n?/g, "\n").slice(0, 40000)
        : "";
      if (!body.trim()) continue;
      result.push({ id, type: "text", title, body, ...(item.format === "rich" ? { format: "rich" as const } : {}) });
      seen.add(id);
      continue;
    }
    if (item.type === "image") {
      const media = normalizeFeaturedEmbed(item);
      if (!media) continue;
      const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : undefined;
      const alt = text(item.alt, 300), caption = text(item.caption, 300), credit = text(item.credit, 300), license = text(item.license, 120);
      result.push({ id, ...media, ...(item.locale === "fr" || item.locale === "en" || item.locale === "pl" || item.locale === "es" ? { locale: item.locale } : {}), ...(alt ? { alt } : {}), ...(caption ? { caption } : {}), ...(credit ? { credit } : {}), ...(license ? { license } : {}) });
      seen.add(id);
      continue;
    }
    const media = normalizeFeaturedEmbed(item);
    if (!media) continue;
    result.push({ id, ...media });
    seen.add(id);
  }
  return result;
}

/** Return the media for one edition; untagged legacy media remains shared. */
export function inlineMediaForLocale(value: unknown, locale: "fr" | "en" | "pl" | "es"): InlinePostMedia[] {
  const result:InlinePostMedia[]=[];
  for(const media of normalizeInlinePostMedia(value)){
    if("locale" in media&&media.locale&&media.locale!==locale)continue;
    if(media.type!=="carousel"){result.push(media);continue;}
    const items=media.items.filter(item=>!item.locale||item.locale===locale);
    if(items.length)result.push({...media,items});
  }
  return result;
}
/** Removes a media block after the author deletes it from the media list. */
export function removeInlineMediaMarker(html: string, id: string) {
  if (!INLINE_MEDIA_ID.test(id)) return html;
  const escaped = mediaMarker(id);
  return html.replaceAll(`<p>${escaped}</p>`, "").replaceAll(escaped, "");
}
