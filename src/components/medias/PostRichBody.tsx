"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";
import { parseDocument } from "htmlparser2";
import { UniversesWidget } from "@/components/notes/UniversesWidget";
import type { InlinePostMedia } from "@/lib/types";
import { getL } from "@/lib/i18n-content";
import { inlineMediaForLocale } from "@/lib/post-inline-media";
import { FeaturedMedia } from "@/components/medias/FeaturedMedia";
import { ArticleInlineImage } from "@/components/medias/ArticleInlineImage";
import { NativeInfographic, nativeInfographicData } from "@/components/medias/NativeInfographic";
import { ScrollableTextMedia } from "@/components/medias/ScrollableTextMedia";
import { AliceInfographic, aliceInfographicImageIds, isAliceInfographic, Episode10Infographic, episode10InfographicData, Episode9Infographic, episode9InfographicData, Episode8Infographic, episode8InfographicData, Episode67Infographic, episode67InfographicData, Episode35Infographic, episode35InfographicData, Episode12Infographic, episode12InfographicData } from "@/components/medias/AliceInfographic";
import { DiscourseInfographic, discourseInfographicData, GaslightingInfographic, gaslightingInfographicData, Discourse34Infographic, discourse34InfographicData, Discourse56Infographic, discourse56InfographicData, ServantInfographic, servantInfographicData } from "@/components/medias/AliceInfographic";
import { MediaCarousel } from "@/components/shared/MediaCarousel";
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

type Segment = { html: string } | { mediaId: string } | { recommendation: true };

/** Pick a natural break near the midpoint without splitting an HTML element. */
function recommendationOffset(body: string, isMarkup: boolean): number {
  const nearest = (offsets: number[]) =>
    offsets.reduce((best, offset) => Math.abs(offset - body.length / 2) < Math.abs(best - body.length / 2) ? offset : best);
  if (!isMarkup) {
    const offsets = [...body.matchAll(/\n\s*\n/g)].map(match => (match.index ?? 0) + match[0].length)
      .filter(offset => body.slice(0, offset).trim() && body.slice(offset).trim());
    return offsets.length ? nearest(offsets) : body.length;
  }
  const nodes = parseDocument(body, { withStartIndices: true }).children;
  const blocks = nodes.flatMap(node => {
    if (node.type !== "tag" || node.startIndex == null || node.startIndex <= 0 ||
        !body.slice(0, node.startIndex).trim() || !body.slice(node.startIndex).trim()) return [];
    return [{ name: node.name, offset: node.startIndex }];
  });
  const headings = blocks.filter(block => /^h[23]$/.test(block.name)).map(block => block.offset);
  const paragraphs = blocks.filter(block => /^(p|div|blockquote|ul|ol|figure)$/.test(block.name)).map(block => block.offset);
  return headings.length ? nearest(headings) : paragraphs.length ? nearest(paragraphs) : body.length;
}
function EmbeddedItem({ item, title, locale, media }: { item: InlinePostMedia; title: string; locale: "fr" | "en" | "pl" | "es"; media: InlinePostMedia[] }) {
  const ui = useEditionCopy();
  if (item.type === "text") {
    if (isAliceInfographic(item)) return <AliceInfographic item={item} media={media} />;
    if (episode10InfographicData(item)) return <Episode10Infographic item={item} />;
    if (episode9InfographicData(item)) return <Episode9Infographic item={item} />;
    if (episode8InfographicData(item)) return <Episode8Infographic item={item} />;
    if (episode67InfographicData(item)) return <Episode67Infographic item={item} />;
    if (episode35InfographicData(item)) return <Episode35Infographic item={item} />;
    if (episode12InfographicData(item)) return <Episode12Infographic item={item} />;
    if (discourseInfographicData(item)) return <DiscourseInfographic item={item} />;
    if (gaslightingInfographicData(item)) return <GaslightingInfographic item={item} />;
    if (discourse34InfographicData(item)) return <Discourse34Infographic item={item} />;
    if (discourse56InfographicData(item)) return <Discourse56Infographic item={item} />;
    if (servantInfographicData(item)) return <ServantInfographic item={item} />;
    if (nativeInfographicData(item)) return <NativeInfographic item={item} />;
    return <ScrollableTextMedia title={ui(item.title)} body={item.body} format={item.format} />;
  }
  if (item.type === "carousel") {
    const items = item.items.filter(media => !media.locale || media.locale === locale);
    if (!items.length) return null;
    return <section aria-label={ui(item.title || "Carrousel de photos et vidéos")}
      className="min-w-0 rounded-2xl border border-cyan-200/15 bg-white/[0.025] px-3 py-4 sm:px-4">
      {item.title && <h3 className="mb-3 break-words text-sm font-semibold text-cyan-50">{ui(item.title)}</h3>}
      <MediaCarousel items={items} />
    </section>;
  }
  if (item.type === "image") {
    const caption = getL(item.caption, locale);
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
  if (!item || item.type !== "text" || !translate) return false;
  return Boolean(legacyInternalPublicationPost(item.title, item.body, posts, locale, translate));
}

const MEDIA_BLOCK = /<p>\s*\[\[MEDIA:([a-zA-Z0-9_-]{8,80})\]\]\s*<\/p>|\[\[MEDIA:([a-zA-Z0-9_-]{8,80})\]\]/g;

export function PostRichBody({ polish=false, html, inlineMedia, title, className, recommendation = false }: {
  polish?: boolean; html: string; inlineMedia?: InlinePostMedia[]; title: string; className?: string; recommendation?: boolean;
}) {
  const ui = useEditionCopy();
  const portfolio = useOptionalPortfolio();
  const posts = portfolio?.data.socialPosts ?? [];
  const locale = polish ? "pl" : portfolio?.locale ?? "fr";
  const translate = portfolio?.l;
  const slotClass = (item: InlinePostMedia | undefined) =>
    isEditorialPreview(item, posts, locale, translate) ? "editorial-preview-slot min-w-0" : "min-w-0";
  const embeds = inlineMediaForLocale(inlineMedia, locale);
  const consumedImageIds = new Set(embeds.filter(isAliceInfographic).flatMap(item => aliceInfographicImageIds(item.id)));
  // Existing posts without inline media remain unchanged.
  if (!embeds.length && !recommendation) return <RichHtml html={withoutSavedColor(html)} className={inkClass(className)} lockLineHeight={1.7} />;
  const isMarkup = looksLikeHtml(html);
  const { body, lineHeight } = isMarkup ? extractRichSpacing(html) : { body: html, lineHeight: DEFAULT_LINE_HEIGHT };
  const segments: Segment[] = [];
  const located = new Set<string>();

  const events: Array<{ start: number; end: number; segment: Segment }> = [];
  if (embeds.length) {
    for (const match of body.matchAll(MEDIA_BLOCK)) {
      const start = match.index ?? 0;
      const id = match[1] ?? match[2];
      events.push({ start, end: start + match[0].length, segment: { mediaId: id } });
      located.add(id);
    }
  }
  if (recommendation) {
    let offset = recommendationOffset(body, isMarkup);
    const overlap = events.find(event => event.start < offset && offset < event.end);
    if (overlap) offset = overlap.end;
    events.push({ start: offset, end: offset, segment: { recommendation: true } });
  }
  events.sort((a, b) => a.start - b.start || a.end - b.end);
  let end = 0;
  for (const event of events) {
    if (event.start > end) segments.push({ html: body.slice(end, event.start) });
    segments.push(event.segment);
    end = event.end;
  }
  if (end < body.length) segments.push({ html: body.slice(end) });
  // The former editor (Oct 19) sometimes saved the media in inlineMedia but
  // rejected its position marker. Render these orphaned assets after the text,
  // rather than silently losing existing videos or photos.
  const localizedBlocks = new Set<string>();
  const family = (id: string) => id.replace(/-(fr|en|pl|es)$/, "");
  for (const media of embeds) {
    if (media.type === "text" && located.has(media.id) && family(media.id) !== media.id)
      localizedBlocks.add(family(media.id));
  }
  const unplaced = embeds.filter(media => !located.has(media.id) &&
    !(media.type === "text" && family(media.id) !== media.id && localizedBlocks.has(family(media.id))));
  if (!located.size && !recommendation) {
    return <div className="min-w-0 space-y-5">
      <RichHtml html={withoutSavedColor(html)} className={inkClass(className)} lockLineHeight={1.7} />
      {unplaced.filter(media => !consumedImageIds.has(media.id)).map(media => <div key={media.id} className={slotClass(media)}>
        <EmbeddedItem item={media} title={ui(title)} locale={locale} media={embeds} />
      </div>)}
    </div>;
  }
  return <div className="min-w-0 space-y-5">
    {segments.map((segment, i) => {
      if ("recommendation" in segment) return <UniversesWidget key={i} current="air" />;
      if ("mediaId" in segment) {
        const item = embeds.find(media => media.id === segment.mediaId);
        return item && !consumedImageIds.has(item.id) ? <div key={i} className={slotClass(item)}><EmbeddedItem item={item} title={ui(title)} locale={locale} media={embeds} /></div> : null;
      }
      if (!segment.html.trim()) return null;
      const part = isMarkup ? wrapWithRichSpacing(segment.html, lineHeight) : segment.html;
      return <RichHtml key={i} html={withoutSavedColor(part)} className={inkClass(className)} lockLineHeight={1.7} />;
    })}
    {unplaced.filter(media => !consumedImageIds.has(media.id)).map(media => <div key={media.id} className={slotClass(media)}>
      <EmbeddedItem item={media} title={ui(title)} locale={locale} media={embeds} />
    </div>)}
  </div>;
}
