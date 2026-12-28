"use client";
import { notesLabel } from "@/lib/notes-label";
import { chapterNavigation } from "@/lib/chapter-navigation";
import {useEditionLanguage} from "@/components/i18n/EditionLink";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import Link from "@/components/i18n/EditionLink";
import { openCardSurface } from "@/components/shared/openCardSurface";

import { BookOpen, EyeOff, FileDown, Pencil, Pin, Trash2 } from "lucide-react";
import { GlassCard } from "@/components/glass/GlassCard";
import { Button } from "@/components/ui/button";
import { PublicationCardBody } from "@/components/medias/PublicationCardBody";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { FeaturedMedia } from "@/components/medias/FeaturedMedia";
import { PostCover } from "@/components/media/PostCover";
import { PostActions } from "@/components/medias/PostActions";
import type { SocialPost, FeaturedEmbed } from "@/lib/types";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { isTeaserPost, TEASER_LABEL, TEASER_PUBLIC_LINE } from "@/lib/post-publication";
import { ArticleInlineImage } from "@/components/medias/ArticleInlineImage";
import { cn } from "@/lib/utils";
import { choosePinToReplace } from "./pin-choice";

function formatDate(iso: string, language:string) {
  const value = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
  return Number.isNaN(value.getTime()) ? iso : value.toLocaleDateString(language==="en-US"?"en-US":"fr-FR", { day: "numeric", month: "long", year: "numeric" });
}
export function SocialPostCard({ post, index, onEdit, onTagClick, onCategoryClick }: {
  post: SocialPost;
  index: number;
  onEdit: (post: SocialPost) => void;
  onTagClick?: (tag: string) => void;
  onCategoryClick?: () => void;
}) {
  const language=useEditionLanguage();
  const ui = useEditionCopy();
  const { l, editMode, removeSocialPost, updateSocialPost, data } = usePortfolio();
  const title = l(post.title).trim() || (editMode && !post.visible ? "Brouillon sans titre" : "");
  const description = l(post.description);
  const category = coercePostCategory(post);
  const isBook = category === "Livre";
  const teaser = isTeaserPost(post);
  const featured: FeaturedEmbed | null = teaser ? null : (post.featuredEmbed ?? (post.youtubeUrl ? { type: "youtube", url: post.youtubeUrl } : null));

  return (
    <article className="min-w-0 cursor-pointer" onClick={openCardSurface}>
      <GlassCard glow className={cn("min-w-0 overflow-hidden p-0 ring-1 ring-cyan-300/10", !post.visible && "opacity-70")}>
        <PostCover post={post} priority={index === 0} feed />
        <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
          <header className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {!onCategoryClick && <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-100/15 bg-cyan-100/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-100/75">
                  {isBook && <BookOpen className="h-3 w-3" />} {ui(notesLabel(category,language))}
                </span>}
                <time dateTime={post.date} className="text-[11px] font-medium text-zinc-500">{ui(formatDate(post.date,language))}</time>
                {editMode && !post.visible && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-100">
                    <EyeOff className="h-3 w-3" />{ui(" Brouillon ")}</span>
                )}
                {teaser && (
                  <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-semibold tracking-[0.04em] text-zinc-100">
                    {ui(TEASER_LABEL)}
                  </span>
                )}
              </div>
              <h3 className="entry-title entry-title--card entry-title--plain break-words">
                <Link href={`/notes/${post.id}`} data-card-primary className="hover:text-[#f3e6cf]">{ui(title)}</Link>
              </h3>
              {post.subtitle && <p className="entry-subtitle entry-subtitle--card entry-subtitle--plain break-words">{l(post.subtitle)}</p>}
            </div>
            {editMode && <div className="flex shrink-0 items-center gap-1">
              <Button type="button" variant="ghost" size="icon" className={cn("h-8 w-8", post.pinned ? "text-cyan-100" : "text-zinc-400")} title={ui(post.pinned ? "Retirer l'épingle" : "Épingler")} onClick={() => {
                if (post.pinned) {
                  updateSocialPost(post.id, { pinned: false, pinnedAt: null });
                  return;
                }
                const replaceId = choosePinToReplace(data.socialPosts ?? [], post);
                if (replaceId === null) return;
                updateSocialPost(post.id, { pinned: true, pinnedAt: new Date().toISOString() }, replaceId);
              }}>
                <Pin className="h-4 w-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-zinc-400" title={ui("Modifier")} onClick={() => onEdit(post)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-red-400" title={ui("Supprimer")} onClick={() => {
                if (window.confirm("Supprimer cette publication ?")) removeSocialPost(post.id);
              }}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>}
          </header>

          {!teaser && featured && <FeaturedMedia media={featured} title={ui(title)} />}
          {!teaser && post.fileKind === "image" && post.fileUrl && post.fileUrl !== post.bookCoverUrl &&
            post.fileUrl !== featured?.url && <ArticleInlineImage src={post.fileUrl} alt={ui(title)} />}

          {teaser ? (
            <p className="text-sm leading-7 text-zinc-400">{ui(TEASER_PUBLIC_LINE)}</p>
          ) : description || isBook ? (
            <PublicationCardBody section="notes" post={post} html={description} title={title} indexOnly={isBook} />
          ) : null}

          {post.tags?.length ? <ul className="flex min-w-0 flex-wrap gap-1.5">
            {post.tags.map(tag => <li key={tag}><button type="button" onClick={() => onTagClick?.(tag)}
              className="break-words rounded-full border border-white/10 px-2 py-0.5 text-left text-[11px] text-white/55 hover:text-white">{ui((tag === "Livre" || (language === "en-US" && tag === "Book")) ? notesLabel("Livre",language) : tag)}</button></li>)}
          </ul> : null}

          {!teaser && post.fileKind === "pdf" && post.fileUrl && <a href={post.fileUrl} target="_blank" rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-2 break-words text-xs text-white/60 hover:text-white">
            <FileDown className="h-3.5 w-3.5" />{post.fileName || "Télécharger le document"}
          </a>}

          {!teaser && isBook && post.bookPdfUrl && <a href={post.bookPdfUrl} target="_blank" rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-2 text-xs text-white/55 hover:text-white">
            <FileDown className="h-3.5 w-3.5" />{ui(" Télécharger le chapitre ")}</a>}

          {onCategoryClick ? <div className="scope-card-footer notes-card-footer border-t border-white/10 pt-3">
            <PostActions postId={post.id} title={ui(title)} visible={post.visible !== false} card />
            <nav aria-label={isBook ? chapterNavigation(language).classification : language === "en-US" ? "Article classification" : "Classement de l’article"} className="scope-card-classification">
              <button type="button" className="scope-card-category" onClick={onCategoryClick}>{ui(notesLabel(category,language))}</button>
              {isBook && title && <button type="button" className="scope-card-series" onClick={onCategoryClick}>{ui(title)}</button>}
            </nav>
            <Link href={`/notes/${post.id}`} className="notes-card-open text-[13px] font-medium text-white/80 hover:text-white">
              {language === "pl" && isBook ? "Czytaj rozdział" : ui(isBook ? "Lire le chapitre" : "Ouvrir")}
            </Link>
          </div> : <div className="flex flex-col gap-3 border-t border-white/10 pt-3">
            <PostActions postId={post.id} title={ui(title)} visible={post.visible !== false} card />
            <Link href={`/notes/${post.id}`} className="self-end text-[13px] font-medium text-white/80 hover:text-white">{language === "pl" && isBook ? "Czytaj rozdział" : ui(isBook ? "Lire le chapitre" : "Ouvrir")}</Link>
          </div>}
        </div>
      </GlassCard>
    </article>
  );
}
