import type { FeaturedEmbed } from "@/lib/types";
import { vimeoCanonical } from "@/lib/utils";
import { isR2Url } from "@/lib/blob-upload";

/** Relative paths emitted by the frozen Cloudflare snapshot are already guarded by the vault. */
export function protectedEditorialAssetPath(value: string): string | null {
  const match=value.match(/^\/(?:sandbox-media00000000000\/)?api\/editorial\/assets\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\/([\w.-]{1,160})$/);
  return match && match[1]!=="." && match[1]!==".." ? value : null;
}

function posterOf(raw: unknown) {
  if (!raw || typeof raw !== "object" || !("posterUrl" in raw)) return undefined;
  const value = (raw as { posterUrl?: unknown }).posterUrl;
  if (typeof value !== "string" || value.length > 2048) return undefined;
  const protectedPath=protectedEditorialAssetPath(value.trim());
  if(protectedPath && /\.(?:jpe?g|png|webp|avif)$/i.test(protectedPath))return protectedPath;
  try {
    const poster = new URL(value.trim());
    if (poster.protocol !== "https:" || poster.username || poster.password) return undefined;
    if (!/\.(?:jpe?g|png|webp|avif)$/i.test(poster.pathname)) return undefined;
    return poster.toString();
  } catch {
    return undefined;
  }
}

/** Only allow known embeds. Never render arbitrary HTML/iframe supplied by authors. */
export function normalizeFeaturedEmbed(raw: unknown): FeaturedEmbed | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Partial<FeaturedEmbed>;
  if (typeof item.url !== "string" || item.url.length > 2048) return null;
  const url = item.url.trim();
  const protectedPath=protectedEditorialAssetPath(url);
  if(protectedPath){
    if(item.type==="image")return {type:"image",url:protectedPath};
    if(item.type==="video" && /\.(?:mp4|webm|ogg|mov)$/i.test(protectedPath)){
      const posterUrl=posterOf(item);
      return {type:"video",url:protectedPath,...(posterUrl?{posterUrl}:{})};
    }
    return null;
  }
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase();
    if (item.type === "youtube") {
      const youtubeHosts = ["youtube.com","www.youtube.com","m.youtube.com","music.youtube.com","youtube-nocookie.com","www.youtube-nocookie.com","youtu.be","www.youtu.be"];
      if (!youtubeHosts.includes(host)) return null;
      let id = host.endsWith("youtu.be") ? u.pathname.split("/")[1] : u.searchParams.get("v");
      if (!id) id = u.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/)?.[1] ?? null;
      if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
      return { type: "youtube", url: "https://www.youtube.com/watch?v=" + id };
    }
    if (item.type === "vimeo") {
      const canonical = vimeoCanonical(url);
      return canonical ? { type: "vimeo", url: canonical } : null;
    }
    if (item.type === "x") {
      if (!["x.com","www.x.com","twitter.com","www.twitter.com","mobile.twitter.com"].includes(host)) return null;
      const id = u.pathname.match(/\/status(?:es)?\/(\d{5,25})/)?.[1];
      return id ? { type: "x", url: "https://x.com/i/status/" + id } : null;
    }
    if (item.type === "image") {
      if (u.username || u.password || !host.includes(".")) return null;
      return { type: "image", url: u.toString() };
    }
    if (item.type === "video") {
      // Allow R2-hosted videos or direct https video files
      const isVideoExt = /\.(mp4|webm|ogg|mov)$/i.test(u.pathname);
      if (isR2Url(url) || isVideoExt) {
        const posterUrl = posterOf(item);
        return { type: "video", url: u.toString(), ...(posterUrl ? { posterUrl } : {}) };
      }
      return null;
    }
  } catch { return null; }
  return null;
}
/** Accept a link or copied iframe HTML. Extract only its URL, never persist HTML. */
export function featuredEmbedFromInput(type: FeaturedEmbed["type"], raw: string): FeaturedEmbed | null {
  const input = raw.trim();
  const fromTag = input.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1] || "";
  // Some providers wrap a post URL in blockquote markup.
  const candidate = fromTag || input;
  return normalizeFeaturedEmbed({ type, url: candidate.replace(/&/g, "&") });
}
