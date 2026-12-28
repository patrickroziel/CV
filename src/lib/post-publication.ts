import type { SocialPost, SocialPostCoverSource } from "@/lib/types";
import { isVideoFileUrl } from "@/lib/cover-motion";

export function isTeaserPost(post: { contentHidden?: boolean | null }): boolean {
  return post.contentHidden === true;
}

export function isWipCover(post: { coverSource?: SocialPostCoverSource | null }): boolean {
  return post.coverSource === "wip";
}

/** Cover actually shown. A work-in-progress cover has no image URL. */
export function visibleCoverUrl(post: {
  coverSource?: SocialPostCoverSource | null;
  bookCoverUrl?: string | null;
}): string | null {
  if (post.coverSource === "wip") return null;
  const url = typeof post.bookCoverUrl === "string" ? post.bookCoverUrl.trim() : "";
  if (!url || isVideoFileUrl(url)) return null;
  return url;
}

export const TEASER_LABEL = "Work in progress — en cours d’édition";
export const TEASER_PUBLIC_LINE = "Work in progress — en cours d’édition.";

/**
 * Public copies must not carry the unpublished body, inline media or files.
 * Title, subtitle, cover and the teaser flag stay.
 */
export function concealHiddenPost<T extends SocialPost>(post: T): T {
  if (!isTeaserPost(post)) return post;
  return {
    ...post,
    ...(post.spoilerWarning ? {spoilerWarning:null} : {}),
    ...(post.audiovisualReferences?.length ? {audiovisualReferences:[]} : {}),
    description: typeof post.description === "string" ? "" : {},
    ...(post.seo?{seo:{...post.seo,descriptionPl:undefined,descriptionEn:undefined,descriptionFr:undefined}}:{}),
    ...(post.explanatoryNotes ? {explanatoryNotes:{}} : {}),
    youtubeUrl: null,
    featuredEmbed: null,
    inlineMedia: [],
    fileUrl: null,
    fileKind: null,
    fileName: null,
    bookPdfUrl: null,
    bookPdfName: null,
  };
}
