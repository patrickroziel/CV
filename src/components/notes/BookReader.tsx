"use client";
import { languageUrl } from "@/lib/editions/urls";
import { polishArticlePath } from "@/lib/seo-article-routes";
import { notesLabel, polishMemoirIds } from "@/lib/notes-label";

import {useEditionLanguage,useArticleRoutes} from "@/components/i18n/EditionLink";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import Link from "@/components/i18n/EditionLink";
import { ArrowLeft, ChevronLeft, ChevronRight, FileDown, PenLine } from "lucide-react";
import { useMemo } from "react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { PostCover } from "@/components/media/PostCover";
import { PostActions } from "@/components/medias/PostActions";
import { PostRichBody } from "@/components/medias/PostRichBody";
import { ExplanatoryNotes } from "@/components/medias/ExplanatoryNotes";
import { NotesBottomNav, PostPager } from "@/components/notes/PostPager";
import { ReaderCategoryRail } from "@/components/notes/ReaderCategoryRail";
import { ArticlePartNav, ReadingTitle } from "@/components/medias/ArticlePartNav";
import { compareBookChapters } from "@/lib/book-order";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { isTeaserPost, TEASER_LABEL, TEASER_PUBLIC_LINE } from "@/lib/post-publication";
import { articleBodyId, prepareArticleParts } from "@/lib/article-parts";
import { orderedNotes, withNoteCalls, notesForDisplayedBody } from "@/lib/explanatory-notes";
import { shareExcerpt } from "@/lib/post-excerpt";
import { FeaturedMedia } from "@/components/medias/FeaturedMedia";
import { RichHtml } from "@/components/shared/RichHtml";
import { BOOK_NOTICE, BOOK_NOTICE_LABEL, airNoticeHtml } from "@/lib/air-notices";
import type { SocialPost } from "@/lib/types";

function sortBookPosts(posts: SocialPost[]) {
  return [...posts]
    .filter((post) => coercePostCategory(post) === "Livre")
    .sort(compareBookChapters);
}

function formatDate(iso: string, language:string) {
  const raw = iso.length === 10 ? `${iso}T12:00:00` : iso;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(language==="en-US"?"en-US":"fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function BookReader({ polish = false, polishAvailable = false, id, initialPost = null, seedPosts = [] }: { polish?: boolean; polishAvailable?: boolean; id: string; initialPost?: SocialPost | null; seedPosts?: SocialPost[] }) {
  const language=useEditionLanguage();
  const routes=useArticleRoutes();
  const ui = useEditionCopy();
  const { data, editMode, l, isHydrated, locale: siteLocale } = usePortfolio();
  const locale = polish ? "pl" : siteLocale;

  const books = useMemo(
    () => sortBookPosts(data.socialPosts ?? []).filter((post) => editMode || post.visible !== false),
    [data.socialPosts, editMode]
  );
  const index = books.findIndex((post) => post.id === id);
  const stored = index >= 0 ? books[index] : null;
  const post = polish ? initialPost : editMode ? stored : (initialPost ?? stored);

  if (!post && !isHydrated && !initialPost) {
    return <div className="mx-auto h-40 max-w-3xl animate-pulse rounded-3xl border border-white/5 bg-white/[0.025]" />;
  }

  if (!post) {
    return (
      <div className="mx-auto max-w-2xl px-3 sm:px-6">
        <Link href="/notes" className="inline-flex items-center gap-2 text-sm text-cyan-100/70 hover:text-cyan-50">
          <ArrowLeft className="h-4 w-4" />{ui(" Retour à Notes ")}</Link>
        <div className="mt-6 rounded-3xl border border-white/10 bg-black/25 p-6 text-center backdrop-blur-xl sm:p-10">
          <p className="text-sm text-zinc-400">{ui("Ce chapitre n’est pas disponible.")}</p>
        </div>
      </div>
    );
  }

  const read = (field: SocialPost["title"]) => polish ? (typeof field === "object" ? field?.pl ?? "" : "") : l(field);
  const title = read(post.title).trim() || (editMode && !post.visible ? "Brouillon sans titre" : "");
  const subtitle = post.subtitle ? read(post.subtitle) : "";
  const body = read(post.description);
  const teaser = isTeaserPost(post);
  const bodyId = articleBodyId("notes", post.id);
  const article = prepareArticleParts(teaser ? "" : withNoteCalls(body, notesForDisplayedBody(post, body, locale), post.id), bodyId, false, true);
  const hasNotes = !teaser && orderedNotes(body, notesForDisplayedBody(post, body, locale)).length > 0;
  const showNotice = post.noticesHidden !== true;

  return (
    <div className="mx-auto min-w-0 max-w-3xl px-3 sm:px-6">
      <ReaderCategoryRail post={post} seedPosts={seedPosts} universe="notes" polish={polish} title={title} />
      <div data-site-tools-slot className="site-tools-slot reader-site-tools" />
      <div className={hasNotes ? "explanatory-note-frame mt-6" : ""}>
      <article data-section-tone="notes" className={`${hasNotes ? "mt-0" : "mt-6"} min-w-0 overflow-visible rounded-[1.75rem] border border-white/10 bg-[rgba(3,16,20,0.72)] shadow-2xl backdrop-blur-2xl sm:rounded-[2rem]`}>
        <div className="overflow-hidden rounded-t-[1.7rem] sm:rounded-t-[1.95rem]">
          <PostCover post={post} className="border-b border-white/10" />
        </div>

        <div className="min-w-0 p-4 sm:p-8 md:p-10">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-[11px] tracking-[0.04em] text-cyan-100/50">
            <span>{polish ? "Wspomnienia" : locale === "en" ? "Memoir" : "Récit de vie"}</span>
            <span aria-hidden>·</span>
            <time dateTime={post.date}>{polish ? new Date(post.date).toLocaleDateString("pl-PL",{dateStyle:"long"}) : ui(formatDate(post.date,language))}</time>
            {teaser ? <><span aria-hidden>·</span><span>{ui(TEASER_LABEL)}</span></> : null}
          </div>

          <div className="chapter-title-row">
          <h1 id={`note-title-${post.id}`} className="entry-title max-w-full break-words">{ui(title)}</h1>
          {(polish || polishAvailable) && <nav aria-label="Français / English / Polski" className="chapter-language-switch inline-flex max-w-full items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.03] p-0.5 text-[11px] text-cyan-100/70">
            {([["fr","Français"],["en","English"],["pl","Polski"]] as const).map(([code,label]) =>
              <a key={code} hrefLang={code} lang={code} aria-current={code===locale?"page":undefined}
                 className={`rounded-full px-2 py-1 transition-colors focus-visible:outline focus-visible:outline-cyan-200 ${code===locale?"bg-cyan-100/15 font-semibold text-cyan-50":"hover:bg-white/10 hover:text-cyan-50"}`}
                 href={languageUrl("/notes/"+id,code,routes)} title={label} aria-label={label}>{code.toUpperCase()}</a>)}
          </nav>}
          </div>
          {subtitle ? (
            <p className="entry-subtitle break-words">
              {ui(subtitle)}
            </p>
          ) : null}
          {showNotice ? (
            <aside className="mt-4 flex min-w-0 items-start gap-2 border-t border-white/[0.07] pt-3" aria-label={BOOK_NOTICE_LABEL[locale]}>
              <PenLine className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-100/65" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="mb-1 text-xs font-medium text-cyan-100/80">{BOOK_NOTICE_LABEL[locale]}</p>
                <RichHtml html={airNoticeHtml(post.noticeIntro, BOOK_NOTICE, locale)} lockLineHeight={1.5} className="break-words text-xs italic text-white/70 sm:text-[13px] [&_*]:text-inherit" />
              </div>
            </aside>
          ) : null}
          {!teaser ? <ReadingTitle book polish={polish} tone="notes" parts={article.parts} anchorId={`note-title-${post.id}`} title={ui(title)} subtitle={subtitle} /> : null}

          {post.tags?.length ? (
            <div className="mt-5 flex min-w-0 flex-wrap gap-1.5">
              {post.tags.map((tag) => (
                <Link
                  key={tag}
                  href={polish ? polishArticlePath(id) : "/notes"}
                  className="max-w-full break-words rounded-full border border-cyan-300/15 bg-cyan-400/[0.07] px-2.5 py-1 text-[11px] text-cyan-50/80"
                >
                  {polish ? ({"Adaptation":"Przystosowanie","Identité":"Tożsamość","Écriture":"Pisanie","Australie":"Australia","Livre":"Wspomnienia","Montagne":"Góry","Queensland":"Queensland","Origines":"Pochodzenie","Famille":"Rodzina","Immigration":"Imigracja","Pologne":"Polska","Meaux":"Meaux","Intuition":"Intuicja","Perception":"Percepcja","Transmission":"Przekaz","Discernement":"Rozeznanie","Temps":"Czas","Spiritualité":"Duchowość","Shaped":"Shaped","Transmission féminine":"Przekaz kobiecy","Richesse":"Bogactwo","Générosité":"Hojność","Transmission masculine":"Przekaz męski","Autorité":"Autorytet","Pouvoir":"Władza"} as Record<string,string>)[tag] ?? tag : ui((tag === "Livre" || (language === "en-US" && tag === "Book")) ? notesLabel("Livre",language) : tag)}
                </Link>
              ))}
            </div>
          ) : null}

          <div className="my-7 h-px bg-white/[0.07] sm:my-9" />

          <div id={bodyId}>
          {!teaser ? <ArticlePartNav book polish={polish} parts={article.parts} tone="notes" /> : null}
          {teaser ? (
            <p className="text-sm leading-7 text-zinc-400">{ui(TEASER_PUBLIC_LINE)}</p>
          ) : (
            <>
          {(post.featuredEmbed || post.youtubeUrl) && (
            <div className="mb-7">
              <FeaturedMedia media={post.featuredEmbed ?? (post.youtubeUrl ? { type: "youtube", url: post.youtubeUrl } : null)} title={ui(title)} />
            </div>
          )}
          <PostRichBody polish={polish}
            html={article.html}
            inlineMedia={post.inlineMedia}
            title={ui(title)}
            className="notes-force-white book-reading-text min-w-0 max-w-full text-[15px] leading-7 text-white sm:text-base sm:leading-7 [&_*]:max-w-full [&_a]:break-all"
          />

          {post.bookPdfUrl ? (
            <div className="mt-9 border-t border-white/[0.07] pt-6">
              <a
                href={post.bookPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-50 transition hover:bg-cyan-400/20"
              >
                <FileDown className="h-4 w-4 shrink-0" />
                <span className="min-w-0 break-words">{post.bookPdfName?.trim() || "Télécharger le chapitre en PDF"}</span>
              </a>
            </div>
          ) : null}
            </>
          )}
          </div>
          <div className="mt-8">
            <PostActions postId={post.id} title={ui(title)} summary={ui(teaser ? "" : shareExcerpt(body))} visible={post.visible !== false} comments dock />
          </div>
        </div>
      </article>
      {!teaser && <ExplanatoryNotes polish={polish} post={post} body={body} />}
      </div>
      {polish ? <nav className="reader-desktop-pager no-print" aria-label="Nawigacja rozdziałów">
        {polishMemoirIds.indexOf(id)>0 && <a className="reader-desktop-arrow" data-direction="previous" href={polishArticlePath(polishMemoirIds[polishMemoirIds.indexOf(id)-1])} aria-label="Poprzedni rozdział" title="Poprzedni rozdział"><ChevronLeft className="h-5 w-5" aria-hidden/></a>}
        {polishMemoirIds.indexOf(id)>=0 && polishMemoirIds.indexOf(id)<polishMemoirIds.length-1 && <a className="reader-desktop-arrow" data-direction="next" href={polishArticlePath(polishMemoirIds[polishMemoirIds.indexOf(id)+1])} aria-label="Następny rozdział" title="Następny rozdział"><ChevronRight className="h-5 w-5" aria-hidden/></a>}
      </nav> : <PostPager postId={post.id} universe="notes" seedPosts={seedPosts} placement="desktop" />}
      {polish ? <nav className="my-10 flex flex-wrap gap-4 text-sm text-cyan-100" aria-label="Spis treści książki">
        {polishMemoirIds.map((chapter, index) => <a key={chapter} href={polishArticlePath(chapter)} aria-current={id===chapter?"page":undefined}>
          {chapter==="a06e5c7f-4234-4dcf-9e45-19e1f06b39a2" ? "Epilog" : index===0 ? "Przedmowa" : index===1 ? "Prolog" : "Rozdział "+(index-2)}
        </a>)}
      </nav> : <NotesBottomNav post={post} seedPosts={seedPosts} />}
    </div>
  );
}
