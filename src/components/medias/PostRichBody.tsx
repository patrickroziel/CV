"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";
import type { InlinePostMedia } from "@/lib/types";
import { getL } from "@/lib/i18n-content";
import { normalizeInlinePostMedia } from "@/lib/post-inline-media";
import { FeaturedMedia } from "@/components/medias/FeaturedMedia";
import { ArticleInlineImage } from "@/components/medias/ArticleInlineImage";
import { ScrollableTextMedia } from "@/components/medias/ScrollableTextMedia";
import { MediaCarousel } from "@/components/shared/MediaCarousel";
import { InternalPublicationCard } from "@/components/shared/InternalPublicationCard";
import { RichHtml } from "@/components/shared/RichHtml";
import { useOptionalPortfolio } from "@/components/providers/PortfolioProvider";
import { legacyInternalPublicationPost } from "@/lib/internal-publication";
import { DEFAULT_LINE_HEIGHT, extractRichSpacing, wrapWithRichSpacing } from "@/lib/rich-spacing";
import { looksLikeHtml } from "@/lib/sanitize-html";

function withoutSavedColor(html: string) {
  return html
    .replace(/\sdata-rich-color=(?:"[^"]*"|'[^']*')/gi, "")
    .replace(/\sdata-rich-lh=(?:"[^"]*"|'[^']*')/gi, "")
    .replace(/\sstyle=("([^"]*)"|'([^']*)')/gi, (_match, _quoted, doubleQuoted: string | undefined, singleQuoted: string | undefined) => {
      const raw = doubleQuoted ?? singleQuoted ?? "";
      const quote = doubleQuoted != null ? '"' : "'";
      const kept = raw
        .split(";")
        .map((part) => part.trim())
        .filter((part) => part && !/^color\s*:/i.test(part) && !/^line-height\s*:/i.test(part));
      return kept.length ? ` style=${quote}${kept.join("; ")}${quote}` : "";
    });
}

function inkClass(className?: string) {
  return className ? `article-ink ${className}` : "article-ink";
}

type Segment = { html: string } | { mediaId: string };
function EmbeddedItem({ item, title }: { item: InlinePostMedia; title: string }) {
  const ui = useEditionCopy();
  const portfolio = useOptionalPortfolio();
  if (item.type === "text") {
    if (item.card) {
      const card = item.card;
      const target = portfolio?.data.socialPosts.find(post => post.id === card.targetId && post.visible !== false && (post.universe ?? "notes") === card.section);
      return target ? <InternalPublicationCard post={target} /> : null;
    }
    return <ScrollableTextMedia title={ui(item.title)} body={item.body} format={item.format} />;
  }
  if (item.type === "carousel") {
    return <section aria-label={ui(item.title || "Carrousel de photos et vidéos")}
      className="min-w-0 rounded-2xl border border-cyan-200/15 bg-white/[0.025] px-3 py-4 sm:px-4">
      {item.title && <h3 className="mb-3 break-words text-sm font-semibold text-cyan-50">{ui(item.title)}</h3>}
      <MediaCarousel items={item.items} />
    </section>;
  }
  if (item.type === "image") {
    const caption = getL(item.caption);
    const alt = item.alt?.trim() || caption || title || "Image intégrée";
    const note = [caption, item.credit, item.license].filter(Boolean).join(" · ");
    return <figure className="article-inline-figure min-w-0 max-w-full space-y-2 overflow-x-clip">
      <ArticleInlineImage src={item.url} alt={ui(alt)} />
      {note && <figcaption className="text-xs leading-relaxed text-white/70">{ui(note)}</figcaption>}
    </figure>;
  }
  return <FeaturedMedia media={item} title={ui(title)} />;
}

function isEditorialPreview(item: InlinePostMedia | undefined, posts: Parameters<typeof legacyInternalPublicationPost>[2], locale: Parameters<typeof legacyInternalPublicationPost>[3], translate: Parameters<typeof legacyInternalPublicationPost>[4] | undefined) {
  if (!item || item.type !== "text") return false;
  if (item.card) return true;
  if (!translate) return false;
  return Boolean(legacyInternalPublicationPost(item.title, item.body, posts, locale, translate));
}

const MEDIA_BLOCK = /<p>\s*\[\[MEDIA:([a-zA-Z0-9_-]{8,80})\]\]\s*<\/p>|\[\[MEDIA:([a-zA-Z0-9_-]{8,80})\]\]/g;

export function PostRichBody({ html, inlineMedia, title, className }: {
  html: string; inlineMedia?: InlinePostMedia[]; title: string; className?: string;
}) {
  const ui = useEditionCopy();
  const portfolio = useOptionalPortfolio();
  const posts = portfolio?.data.socialPosts ?? [];
  const locale = portfolio?.locale ?? "fr";
  const translate = portfolio?.l;
  const slotClass = (item: InlinePostMedia | undefined) =>
    isEditorialPreview(item, posts, locale, translate) ? "editorial-preview-slot min-w-0" : "min-w-0";
  const embeds = normalizeInlinePostMedia(inlineMedia);
  // Existing posts without inline media remain unchanged.
  if (!embeds.length) return <RichHtml html={withoutSavedColor(html)} className={inkClass(className)} lockLineHeight={1.7} />;
  const isMarkup = looksLikeHtml(html);
  const { body, lineHeight } = isMarkup ? extractRichSpacing(html) : { body: html, lineHeight: DEFAULT_LINE_HEIGHT };
  const segments: Segment[] = [];
  const located = new Set<string>();
  let end = 0;
  for (const match of body.matchAll(MEDIA_BLOCK)) {
    const start = match.index ?? 0;
    if (start > end) segments.push({ html: body.slice(end, start) });
    const id = match[1] ?? match[2];
    segments.push({ mediaId: id });
    located.add(id);
    end = start + match[0].length;
  }
  if (end < body.length) segments.push({ html: body.slice(end) });
  // The former editor (Oct 19) sometimes saved the media in inlineMedia but
  // rejected its position marker. Render these orphaned assets after the text,
  // rather than silently losing existing videos or photos.
  const unplaced = embeds.filter(media => !located.has(media.id));
  if (!located.size) {
    return <div className="min-w-0 space-y-5">
      <RichHtml html={withoutSavedColor(html)} className={inkClass(className)} lockLineHeight={1.7} />
      {unplaced.map(media => <div key={media.id} className={slotClass(media)}>
        <EmbeddedItem item={media} title={ui(title)} />
      </div>)}
    </div>;
  }
  return <div className="min-w-0 space-y-5">
    {segments.map((segment, i) => {
      if ("mediaId" in segment) {
        const item = embeds.find(media => media.id === segment.mediaId);
        return item ? <div key={i} className={slotClass(item)}><EmbeddedItem item={item} title={ui(title)} /></div> : null;
      }
      if (!segment.html.trim()) return null;
      const part = isMarkup ? wrapWithRichSpacing(segment.html, lineHeight) : segment.html;
      return <RichHtml key={i} html={withoutSavedColor(part)} className={inkClass(className)} lockLineHeight={1.7} />;
    })}
    {unplaced.map(media => <div key={media.id} className={slotClass(media)}>
      <EmbeddedItem item={media} title={ui(title)} />
    </div>)}
  </div>;
}
