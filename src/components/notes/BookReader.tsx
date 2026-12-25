"use client";
import {useEditionLanguage} from "@/components/i18n/EditionLink";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import Link from "@/components/i18n/EditionLink";
import { ArrowLeft, FileDown } from "lucide-react";
import { useMemo } from "react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { PostCover } from "@/components/media/PostCover";
import { PostActions } from "@/components/medias/PostActions";
import { PostRichBody } from "@/components/medias/PostRichBody";
import { ExplanatoryNotes } from "@/components/medias/ExplanatoryNotes";
import { NotesBottomNav } from "@/components/notes/PostPager";
import { ArticlePartNav, ReadingTitle } from "@/components/medias/ArticlePartNav";
import { compareBookChapters } from "@/lib/book-order";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { isTeaserPost, TEASER_LABEL, TEASER_PUBLIC_LINE } from "@/lib/post-publication";
import { articleBodyId, prepareArticleParts } from "@/lib/article-parts";
import { orderedNotes, withNoteCalls } from "@/lib/explanatory-notes";
import { shareExcerpt } from "@/lib/post-excerpt";
import { FeaturedMedia } from "@/components/medias/FeaturedMedia";
import { RichHtml } from "@/components/shared/RichHtml";
import { BOOK_NOTICE, airNoticeHtml } from "@/lib/air-notices";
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
  const article = prepareArticleParts(teaser ? "" : withNoteCalls(body, post.explanatoryNotes?.[locale] ?? [], post.id), bodyId);
  const hasNotes = !teaser && orderedNotes(body, post.explanatoryNotes?.[locale] ?? []).length > 0;
  const showNotice = post.noticesHidden !== true;

  return (
    <div className="mx-auto min-w-0 max-w-3xl px-3 sm:px-6">

      {showNotice ? (
        <RichHtml html={airNoticeHtml(post.noticeIntro, BOOK_NOTICE, locale)} lockLineHeight={1.45} className="mt-6 editorial-notice text-[11px] italic leading-4 text-white/55" />
      ) : null}

      <div className={hasNotes ? "explanatory-note-frame mt-3" : ""}>
      <article data-section-tone="notes" className={`${hasNotes ? "mt-0" : showNotice ? "mt-4" : "mt-6"} min-w-0 overflow-visible rounded-[1.75rem] border border-white/10 bg-[rgba(3,16,20,0.72)] shadow-2xl backdrop-blur-2xl sm:rounded-[2rem]`}>
        <div className="overflow-hidden rounded-t-[1.7rem] sm:rounded-t-[1.95rem]">
          <PostCover post={post} className="border-b border-white/10" />
        </div>

        <div className="min-w-0 p-4 sm:p-8 md:p-10">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-[11px] tracking-[0.04em] text-cyan-100/50">
            <span>{polish ? "Książka" : ui("Livre")}</span>
            <span aria-hidden>·</span>
            <time dateTime={post.date}>{polish ? new Date(post.date).toLocaleDateString("pl-PL",{dateStyle:"long"}) : ui(formatDate(post.date,language))}</time>
            {teaser ? <><span aria-hidden>·</span><span>{ui(TEASER_LABEL)}</span></> : null}
          </div>

          {(polish || polishAvailable) && <nav aria-label="Français / English / Polski" className="mt-4 flex flex-wrap gap-4 text-sm text-cyan-100">
            {([["fr","Français"],["en","English"],["pl","Polski"]] as const).map(([code,label]) =>
              <a key={code} hrefLang={code} lang={code} aria-current={code===locale?"page":undefined}
                 className={code===locale?"font-semibold underline":"hover:underline"}
                 href={`${code==="en"?"":"/"+code}/notes/${id}`}>{label}</a>)}
          </nav>}
          <h1 id={`note-title-${post.id}`} className="entry-title mt-4 max-w-full break-words">
            {ui(title)}
          </h1>
          {subtitle ? (
            <p className="entry-subtitle break-words">
              {ui(subtitle)}
            </p>
          ) : null}
          {!teaser ? <ReadingTitle book polish={polish} tone="notes" parts={article.parts} anchorId={`note-title-${post.id}`} title={ui(title)} subtitle={subtitle} /> : null}

          {post.tags?.length ? (
            <div className="mt-5 flex min-w-0 flex-wrap gap-1.5">
              {post.tags.map((tag) => (
                <Link
                  key={tag}
                  href={polish ? "/pl/notes/"+id : "/notes"}
                  className="max-w-full break-words rounded-full border border-cyan-300/15 bg-cyan-400/[0.07] px-2.5 py-1 text-[11px] text-cyan-50/80"
                >
                  {polish ? ({"Adaptation":"Przystosowanie","Identité":"Tożsamość","Écriture":"Pisanie","Australie":"Australia","Livre":"Książka","Montagne":"Góry","Queensland":"Queensland","Origines":"Pochodzenie","Famille":"Rodzina","Immigration":"Imigracja","Pologne":"Polska","Meaux":"Meaux","Intuition":"Intuicja","Perception":"Percepcja","Transmission":"Przekaz","Discernement":"Rozeznanie","Temps":"Czas","Spiritualité":"Duchowość","Shaped":"Shaped","Transmission féminine":"Przekaz kobiecy","Richesse":"Bogactwo","Générosité":"Hojność","Transmission masculine":"Przekaz męski","Autorité":"Autorytet","Pouvoir":"Władza"} as Record<string,string>)[tag] ?? tag : ui(tag)}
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
      {polish ? <nav className="my-10 flex flex-wrap gap-4 text-sm text-cyan-100" aria-label="Spis treści książki"><a href="/pl/notes/883f3417-e81c-4909-8754-9a996b94cb43" aria-current={id==="883f3417-e81c-4909-8754-9a996b94cb43"?"page":undefined}>Przedmowa</a><a href="/pl/notes/4d8afaca-a15f-4dd7-b5b8-61f4dcda3447" aria-current={id==="4d8afaca-a15f-4dd7-b5b8-61f4dcda3447"?"page":undefined}>Prolog</a><a href="/pl/notes/b68c0fb8-7587-4590-b273-6e8dde141bdd" aria-current={id==="b68c0fb8-7587-4590-b273-6e8dde141bdd"?"page":undefined}>Rozdział 0</a><a href="/pl/notes/bd82da90-a940-4a0b-ae6e-9203b124b6fd" aria-current={id==="bd82da90-a940-4a0b-ae6e-9203b124b6fd"?"page":undefined}>Rozdział 1</a><a href="/pl/notes/876e4e10-b8a7-4eaf-9d6c-3f9f0b20b36c" aria-current={id==="876e4e10-b8a7-4eaf-9d6c-3f9f0b20b36c"?"page":undefined}>Rozdział 2</a><a href="/pl/notes/fc80bdec-655d-423d-928d-33c674cab38e" aria-current={id==="fc80bdec-655d-423d-928d-33c674cab38e"?"page":undefined}>Rozdział 3</a><a href="/pl/notes/5248200a-a477-48cf-8fed-475fa4f04bce" aria-current={id==="5248200a-a477-48cf-8fed-475fa4f04bce"?"page":undefined}>Rozdział 4</a></nav> : <NotesBottomNav post={post} seedPosts={seedPosts} />}
    </div>
  );
}
