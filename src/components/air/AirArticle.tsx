"use client";
import { ScopeArticleContext } from "./ScopeArticleContext";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";
import Link from "@/components/i18n/EditionLink";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Layers } from "lucide-react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { PostRichBody } from "@/components/medias/PostRichBody";
import { UniversesWidget } from "@/components/notes/UniversesWidget";
import { ExplanatoryNotes } from "@/components/medias/ExplanatoryNotes";
import { orderedNotes, withNoteCalls, notesForDisplayedBody } from "@/lib/explanatory-notes";
import { FeaturedMedia } from "@/components/medias/FeaturedMedia";
import { PostActions, DockReactions, DockShare } from "@/components/medias/PostActions";
import { PostEditButton } from "@/components/medias/PostEditButton";
import { PostPager } from "@/components/notes/PostPager";
import { ReaderCategoryRail } from "@/components/notes/ReaderCategoryRail";
import { ArticlePartNav, ReadingTitle } from "@/components/medias/ArticlePartNav";
import { getNoteSharePhotos } from "@/lib/notes-preview-image";
import { coverMotionUrl } from "@/lib/cover-motion";
import { displayImageUrl } from "@/lib/display-image";
import { isHeldMediaUrl } from "@/lib/blob-upload";
import { CoverMotion } from "@/components/media/CoverMotion";
import { isTeaserPost, TEASER_LABEL, TEASER_PUBLIC_LINE } from "@/lib/post-publication";
import { WorkInProgress } from "@/components/media/WorkInProgress";
import { RichHtml } from "@/components/shared/RichHtml";
import { articleBodyId, prepareArticleParts, type ArticleSection } from "@/lib/article-parts";
import { AIR_NOTICE_INTRO, AIR_NOTICE_REPLY, airNoticeHtml } from "@/lib/air-notices";
import type { SocialPost } from "@/lib/types";
import { scopeNoticesVisible } from "@/lib/scope";

const FORCE_WHITE_ARTICLE = "adbaf437-0909-4347-a846-7910e702b954";

function ArticleCover({ sources, videoUrl }: { sources: string[]; videoUrl?: string | null }) {
  const [index, setIndex] = useState(0);
  const src = sources[index];
  const motion = videoUrl?.trim() || "";
  if (!motion && (!src || index >= sources.length)) return null;
  return (
    <div className="overflow-hidden rounded-t-[1.35rem]">
      <div className="relative aspect-[3/2] sm:aspect-[16/9] lg:aspect-[16/7]">
        {motion ? (
          <CoverMotion videoUrl={motion} posterUrl={src && !isHeldMediaUrl(src) ? src : null} />
        ) : isHeldMediaUrl(src) ? (
          <WorkInProgress className="absolute inset-0" />
        ) : (
          <img
            src={displayImageUrl(src, 1200)}
            alt=""
            loading="eager" fetchPriority="high"
            decoding="async"
            className="block h-full w-full object-cover object-center"
            onError={() => setIndex((current) => current + 1)}
          />
        )}
      </div>
    </div>
  );
}

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function AirSeriesLine({ label }: { label: string }) {
  const ui = useEditionCopy();
  if (!label) return null;
  return (
    <p className="air-series-line">
      <span className="air-frame-sheen" aria-hidden />
      <span className="air-series-mark" aria-hidden>
        <Layers className="h-3.5 w-3.5" />
      </span>
      <span>{ui(label)}</span>
    </p>
  );
}

function AirReadHead({
  title,
  lead,
  bodyId,
  parts,
}: {
  title: string;
  lead: string;
  bodyId: string;
  parts: ArticleSection[];
}) {
  const ui = useEditionCopy();
  return (
    <>
      <div className="px-5 pt-6 sm:px-10">
        <h1 id={`${bodyId}-title`} className="entry-title break-words">{ui(title)}</h1>
        {lead ? <p className="entry-subtitle break-words">{ui(lead)}</p> : null}
      </div>
      <div className="air-read-head">
        <ReadingTitle anchorId={`${bodyId}-title`} title={ui(title)} subtitle={lead} parts={parts} />
      </div>
    </>
  );
}

export function AirArticle({ id, initialPost = null, seedPosts = [] }: { id: string; initialPost?: SocialPost | null; seedPosts?: SocialPost[] }) {
  const ui = useEditionCopy();
  const { data, editMode, l, isHydrated, locale } = usePortfolio();
  const fromStore = (data.socialPosts ?? []).find(p => p.id === id && p.universe === "air" && (p.visible !== false || editMode));
  const post = editMode ? (fromStore ?? null) : (initialPost ?? fromStore ?? null);
  useEffect(() => {
    const anchor = window.location.hash.replace(/^#/, "");
    if (!anchor || !post) return;
    const jump = () => document.getElementById(anchor)?.scrollIntoView({ block: "start" });
    jump();
    const frame = window.requestAnimationFrame(jump);
    return () => window.cancelAnimationFrame(frame);
  }, [post?.id]);
  const pageRef = useRef<HTMLDivElement>(null);
  const [navSlot, setNavSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setNavSlot(document.getElementById("bottom-nav-slot"));
  }, [post?.id]);
  if (!post && !isHydrated && initialPost === undefined) return <div className="mx-auto h-60 max-w-3xl animate-pulse rounded-2xl bg-white/10" />;
  if (!post) return <div className="mx-auto max-w-3xl px-4 text-zinc-200"><Link href="/air" className="text-cyan-100">{ui("← Retour à Scope")}</Link><p className="mt-8">{ui("Article indisponible.")}</p></div>;
  const title = l(post.title);
  
  const lead = post.articleSubtitle ? l(post.articleSubtitle).trim() : "";
  const bodyId = articleBodyId("air", post.id);
  const teaser = isTeaserPost(post);
  const article = prepareArticleParts(teaser ? "" : withNoteCalls(l(post.description), notesForDisplayedBody(post, l(post.description), locale), post.id), bodyId);
  // Preserve genuine legacy orphan media, but never append a media item that
  // is explicitly placed only in a different language edition.
  const activeDescription = l(post.description);
  const allDescriptions = typeof post.description === "string"
    ? [post.description]
    : Object.values(post.description ?? {}).filter((value): value is string => typeof value === "string");
  const editionMedia = post.inlineMedia?.filter(media => {
    const marker = `[[MEDIA:${media.id}]]`;
    return activeDescription.includes(marker) || !allDescriptions.some(description => description.includes(marker));
  });
  const hasNotes = !teaser && orderedNotes(l(post.description),notesForDisplayedBody(post, l(post.description), locale)).length > 0;
  const showNotices = post.noticesHidden !== true && scopeNoticesVisible(post);
  return <div ref={pageRef} className="mx-auto max-w-3xl px-3 pb-24 sm:px-6">
    <ReaderCategoryRail post={post} seedPosts={seedPosts} universe="air" title={title} />
    <div data-site-tools-slot className="site-tools-slot reader-site-tools" />
    <PostPager postId={post.id} universe="air" seedPosts={seedPosts} placement="desktop" />
    {navSlot ? createPortal(
      <div className="air-float-bar reader-mobile-dock">
        <PostPager
          postId={post.id}
          universe="air"
          seedPosts={seedPosts}
          placement="pills"
          reactions={
            <>
              <DockReactions postId={post.id} />
              <DockShare postId={post.id} sharePath="/air" title={ui(title)} summary={ui(lead)} />
            </>
          }
          extra={<PostEditButton post={post} universe="air" className="dock-icon text-[0px] [&_svg]:h-3.5 [&_svg]:w-3.5" />}
        />
      </div>,
      navSlot,
    ) : null}
    <div className={hasNotes ? "explanatory-note-frame mt-3" : ""}>
    <article data-section-tone="air" className={`air-article air-surface mt-3 overflow-visible rounded-[1.35rem] border backdrop-blur-2xl${post.id === FORCE_WHITE_ARTICLE ? " article-force-white" : ""}`}>
      {post.coverSource === "wip" ? (
        <div className="overflow-hidden rounded-t-[1.35rem]">
          <div className="relative aspect-[3/2] sm:aspect-[16/9] lg:aspect-[16/7]">
            <WorkInProgress className="blob-wip--fill" />
          </div>
        </div>
      ) : (
        <ArticleCover sources={getNoteSharePhotos(post, locale)} videoUrl={coverMotionUrl(post)} />
      )}
      {showNotices && (
        <RichHtml html={airNoticeHtml(post.noticeIntro, AIR_NOTICE_INTRO, locale)} lockLineHeight={1.45} className="px-5 pt-4 italic editorial-notice text-[11px] leading-4 text-white/70 sm:px-10" />
      )}
      <AirReadHead
        title={ui(title)}
        lead={lead}
        bodyId={bodyId}
        parts={article.parts}
      />
      <div id={bodyId} className="space-y-6 px-5 pb-5 sm:px-10 sm:pb-10">
        <ScopeArticleContext post={post}/>
        {teaser ? <><p className="text-sm leading-7 text-white/70">{ui(TEASER_PUBLIC_LINE)}</p>{!editMode && <UniversesWidget current="air" />}</> : <>
        <ArticlePartNav parts={article.parts} tone="air" />
        <FeaturedMedia media={post.featuredEmbed} title={ui(title)}/>
        <PostRichBody html={article.html} inlineMedia={editionMedia} title={ui(title)} recommendation={!editMode} className="air-article-body text-[15px] leading-7 text-white/85 [&_*]:max-w-full" />
        </>}
        <PostActions postId={post.id} title={ui(title)} visible={post.visible!==false} sharePath="/air" comments dock />
        <p className="text-right text-xs tracking-wide text-white/45">{ui(teaser ? `${post.date} · ${TEASER_LABEL}` : post.date)}</p>
        {showNotices && (
          <RichHtml html={airNoticeHtml(post.noticeReply, AIR_NOTICE_REPLY, locale)} lockLineHeight={1.45} className="border-t border-white/10 pt-4 editorial-notice text-[11px] leading-4 text-white/55" />
        )}
      </div>
    </article>
    {!teaser && <ExplanatoryNotes post={post} body={l(post.description)} />}
    </div>
  </div>;
}
