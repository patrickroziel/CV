"use client";
import {useEditionLanguage} from "@/components/i18n/EditionLink";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";
import Link from "@/components/i18n/EditionLink";
import { ArrowLeft, FileDown } from "lucide-react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { PostRichBody } from "@/components/medias/PostRichBody";
import { ExplanatoryNotes } from "@/components/medias/ExplanatoryNotes";
import { orderedNotes, withNoteCalls, notesForDisplayedBody } from "@/lib/explanatory-notes";
import { BookReader } from "@/components/notes/BookReader";
import { FeaturedMedia } from "@/components/medias/FeaturedMedia";
import { PostCover } from "@/components/media/PostCover";
import { PostActions } from "@/components/medias/PostActions";
import { NotesBottomNav, PostPager } from "@/components/notes/PostPager";
import { ReaderCategoryRail } from "@/components/notes/ReaderCategoryRail";
import { ArticlePartNav, ReadingTitle } from "@/components/medias/ArticlePartNav";
import { articleBodyId, prepareArticleParts } from "@/lib/article-parts";
import { shareExcerpt } from "@/lib/post-excerpt";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { isTeaserPost, TEASER_LABEL, TEASER_PUBLIC_LINE } from "@/lib/post-publication";
import { ArticleInlineImage } from "@/components/medias/ArticleInlineImage";
import type { FeaturedEmbed, SocialPost } from "@/lib/types";

function formatDate(iso: string, language:string) {
  const date = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString(language==="en-US"?"en-US":"fr-FR", {
    day: "numeric", month: "long", year: "numeric",
  });
}

export function EntryReader({ polishAvailable = false, id, initialPost = null, seedPosts = [] }: { polishAvailable?: boolean; id: string; initialPost?: SocialPost | null; seedPosts?: SocialPost[] }) {
  const language=useEditionLanguage();
  const ui = useEditionCopy();
  const { data, editMode, l, isHydrated, locale } = usePortfolio();
  const fromStore = (data.socialPosts ?? []).find(item => item.id === id && (editMode || item.visible !== false) && item.universe !== "air");
  const post = editMode ? (fromStore ?? null) : (initialPost ?? fromStore ?? null);

  if (!post && !isHydrated && initialPost === undefined) return <div className="mx-auto h-40 max-w-3xl animate-pulse rounded-3xl border border-white/5 bg-white/[0.025]" />;
  if (!post) return <div className="mx-auto max-w-3xl px-3 sm:px-6">
    <Link href="/notes" className="text-sm text-cyan-100">{ui("← Retour à Notes")}</Link>
    <p className="mt-6 text-sm text-zinc-400">{ui("Cette publication n’est pas disponible.")}</p>
  </div>;
  if (post.category === "Livre" || coercePostCategory(post) === "Livre") return <BookReader polishAvailable={polishAvailable} id={id} initialPost={post} seedPosts={seedPosts} />;

  const field = (value: SocialPost["title"] | undefined, key: "pl" | "es" | "fr") =>
    typeof value === "object" ? value?.[key]?.trim() : key === "fr" ? value : undefined;
  const target = !editMode && (language === "pl" || language === "es") ? language : null;
  const translated = target && field(post.description,target);
  const editorial = !!(target && translated && translated !== field(post.description,"fr") &&
    field(post.title,target) && (!field(post.subtitle,"fr") || field(post.subtitle,target)) &&
    [...translated.matchAll(/\[\[NOTE:([^\]]+)\]\]/g)].every(m=>post.explanatoryNotes?.[target]?.some(n=>n.id===m[1])) &&
    [...translated.matchAll(/\[\[MEDIA:([^\]]+)\]\]/g)].every(m=>post.inlineMedia?.some(n=>n.id===m[1])));
  const display = (value: SocialPost["title"]) => editorial && target ? field(value,target) || l(value) : l(value);
  const state = post as SocialPost & { editionState?: string; nativeEnglish?: boolean };
  const fallback = !editMode && language === "en-US" && state.editionState === "pending" && !state.nativeEnglish ? "en" : undefined;
  const protect = editorial ? "no" as const : undefined;
  const title = display(post.title).trim() || (editMode ? "Brouillon" : "");
  const category = coercePostCategory(post);
  const teaser = isTeaserPost(post);
  const bodyId = articleBodyId("notes", post.id);
  const article = prepareArticleParts(teaser ? "" : withNoteCalls(display(post.description), notesForDisplayedBody(post, display(post.description), locale), post.id), bodyId);
  const hasNotes = !teaser && orderedNotes(display(post.description),notesForDisplayedBody(post, display(post.description), locale)).length > 0;
  const featured: FeaturedEmbed | null = teaser ? null : (post.featuredEmbed ??
    (post.youtubeUrl ? { type: "youtube", url: post.youtubeUrl } : null));

  return <div className="mx-auto min-w-0 max-w-3xl px-3 sm:px-6">
    <ReaderCategoryRail post={post} seedPosts={seedPosts} universe="notes" title={title} />
    <div data-site-tools-slot className="site-tools-slot reader-site-tools" />
    <div className={hasNotes ? "explanatory-note-frame mt-3" : ""}>
    <article data-section-tone="notes" className="mt-3 overflow-visible rounded-[1.75rem] border border-white/10 bg-[rgba(3,16,20,0.72)] shadow-2xl backdrop-blur-2xl">
      <div className="overflow-hidden rounded-t-[1.75rem]">
        <PostCover post={post} alt={ui(title)} />
      </div>
      <div className="min-w-0 px-4 pb-4 pt-5 sm:px-8 sm:pb-8 sm:pt-7 md:px-10 md:pb-10">
        <p className="text-[11px] tracking-[0.04em] text-cyan-100/55">{ui(category)} · {ui(formatDate(post.date,language))}{ui(teaser ? ` · ${TEASER_LABEL}` : "")}</p>
        <h1 translate={protect} data-auto-article={fallback} id={`note-title-${post.id}`} className="entry-title mt-4 break-words">{ui(title)}</h1>
        {post.subtitle && <p translate={protect} data-auto-article={fallback} className="entry-subtitle break-words">{display(post.subtitle)}</p>}
        {!teaser && <ReadingTitle tone="notes" parts={article.parts} anchorId={`note-title-${post.id}`} title={ui(title)} subtitle={post.subtitle ? display(post.subtitle) : ""} />}
        <div translate={protect} data-auto-article={fallback} id={bodyId} className="mt-6 min-w-0 space-y-6">
        {teaser ? <p className="text-sm leading-7 text-zinc-400">{ui(TEASER_PUBLIC_LINE)}</p> : <>
        <ArticlePartNav parts={article.parts} tone="notes" />
        <FeaturedMedia media={featured} title={ui(title)} />
        {post.fileKind === "image" && post.fileUrl && post.fileUrl !== featured?.url && post.fileUrl !== post.bookCoverUrl &&
          <ArticleInlineImage src={post.fileUrl} alt={ui(title)} />}
        <PostRichBody html={article.html} inlineMedia={post.inlineMedia} title={ui(title)} className="notes-force-white min-w-0 max-w-full overflow-hidden text-[15px] text-white [&_*]:max-w-full [&_a]:break-all" />
        {post.fileKind === "pdf" && post.fileUrl && <a href={post.fileUrl} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-100">
          <FileDown className="h-4 w-4" /> {post.fileName || "Télécharger le document"}
        </a>}
        </>}
        <PostActions postId={post.id} title={ui(title)} summary={ui(teaser ? "" : shareExcerpt(display(post.description)))} visible={post.visible !== false} comments dock />
        </div>
      </div>
    </article>
    {!teaser && <div className="contents" translate={protect} data-auto-article={fallback}><ExplanatoryNotes post={post} body={display(post.description)} /></div>}
    </div>
    <PostPager postId={post.id} universe="notes" seedPosts={seedPosts} placement="desktop" />
    <NotesBottomNav post={post} seedPosts={seedPosts} />
  </div>;
}
