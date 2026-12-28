import "server-only";

import { articleId } from "@/lib/seo-article-routes";
import { cache } from "react";
import { getL } from "@/lib/i18n-content";
import { isVideoFileUrl } from "@/lib/cover-motion";
import { stripHtml } from "@/lib/sanitize-html";
import { firstPostLines } from "@/lib/post-excerpt";
import { readPublicPortfolio } from "@/lib/server/portfolio-db";
import type { SocialPost } from "@/lib/types";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { concealHiddenPost, isTeaserPost, isWipCover, TEASER_PUBLIC_LINE } from "@/lib/post-publication";
import { normalizeLightNotes } from "@/lib/lights";
import { youtubeVideoId } from "@/lib/utils";

export const NOTES_ORIGIN = "https://patrickroziel.com";

const isPostId = (id: string) => /^[a-zA-Z0-9_-]{1,128}$/.test(id);

/**
 * Social crawlers do not run our client-side PortfolioProvider.
 * Read the current cloud snapshot on the server, without ever disclosing drafts.
 */
export const listPublicPosts = cache(async function listPublicPosts(): Promise<SocialPost[]> {
  const posts = (await readPublicPortfolio()).data?.socialPosts ?? [];
  return posts
    .filter((post) => post.visible !== false)
    .map((post) => {
      const category = coercePostCategory(post);
      const next = category === post.category ? post : { ...post, category };
      return concealHiddenPost(next);
    });
});

export const listPublicLightIds = cache(async function listPublicLightIds(): Promise<string[]> {
  try {
    const saved = await readPublicPortfolio();
    return normalizeLightNotes(saved.data?.lightNotes)
      .filter((note) => note.visible !== false)
      .map((note) => note.id)
      .filter((id) => isPostId(id));
  } catch {
    return [];
  }
});

const publicPostIndex = cache(async () => new Map((await listPublicPosts()).map(post => [post.id, post])));

export async function getPublicNote(id: string,section?:"notes"|"air"): Promise<SocialPost | null> {
  if (!isPostId(id)) return null;
  const index=await publicPostIndex();
  const key=section?articleId(section,id,await listPublicPosts()):id;
  return index.get(key) ?? null;
}

function validPublicImage(url: unknown): string | null {
  if (typeof url !== "string" || url.length > 2048) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password ||
        !parsed.hostname.includes(".") || isVideoFileUrl(parsed.toString())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function pushYoutubeThumb(options: unknown[], url: unknown) {
  if (typeof url !== "string") return;
  const id = youtubeVideoId(url);
  if (id) options.push(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`);
}

/** Prefer the actual cover, then the first photo, then a YouTube thumbnail. */
export function getNoteSharePhoto(post: SocialPost): string | null {
  if (isWipCover(post)) return null;
  if (isTeaserPost(post)) {
    return validPublicImage(post.bookCoverUrl);
  }
  const options: unknown[] = [post.bookCoverUrl, post.featuredEmbed?.posterUrl];
  if (post.featuredEmbed?.type === "image") options.push(post.featuredEmbed.url);
  if (post.fileKind === "image") options.push(post.fileUrl);
  for (const item of post.inlineMedia ?? []) {
    if (item.type === "video") options.push(item.posterUrl);
    if (item.type === "image") options.push(item.url);
    if (item.type === "carousel") {
      options.push(...item.items.filter((media) => media.type === "image").map((media) => media.url));
    }
  }
  if (post.featuredEmbed?.type === "youtube") pushYoutubeThumb(options, post.featuredEmbed.url);
  pushYoutubeThumb(options, post.youtubeUrl);
  for (const item of post.inlineMedia ?? []) {
    if (item.type === "youtube") pushYoutubeThumb(options, item.url);
  }
  for (const option of options) {
    const image = validPublicImage(option);
    if (image) return image;
  }
  return null;
}

export function titleForSearch(title: string) {
  return title.replace(/^(?:\p{Extended_Pictographic}\uFE0F?\s*)+/u, "").trim() || title;
}

export function getNoteShareText(post: SocialPost, locale: "fr" | "en" = "fr") {
  const title = stripHtml(getL(post.title, locale)).replace(/\s+/g, " ").trim().slice(0, 130) || (locale === "en" ? "Notes by Patrick Roziel" : "Notes de Patrick Roziel");
  const subtitle = stripHtml(getL(post.subtitle, locale)).replace(/\s+/g, " ").trim().slice(0, 180);
  if (isTeaserPost(post)) {
    return { title, subtitle, description: locale === "en" ? "Coming soon." : TEASER_PUBLIC_LINE };
  }
  const lines = firstPostLines(getL(post.description, locale));
  const description = lines.join(" ") || subtitle || (locale === "en" ? "From Patrick Roziel’s Notes." : "Une publication de Patrick Roziel, dans Notes.");
  return { title, subtitle, description };
}
