"use client";
import { notesLabel } from "@/lib/notes-label";
import { chapterNavigation } from "@/lib/chapter-navigation";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import { useFeedWindow } from "@/components/medias/useFeedWindow";
import { useLayoutEffect, useMemo, useState, useRef, Fragment } from "react";
import Link, { useEditionLanguage } from "@/components/i18n/EditionLink";
import { BookOpen, ChevronDown, Eye, Library, List, Music, PenLine, Plus, Sparkles, UserRound } from "lucide-react";
import { AirTagTicker } from "@/components/air/AirTagTicker";
import { SectionDock } from "@/components/layout/SectionDock";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { SocialPostCard } from "@/components/medias/SocialPostCard";
import dynamic from "next/dynamic";
import type { SocialPostFormValues } from "@/components/medias/SocialPostForm";
const SocialPostForm = dynamic(() => import("@/components/medias/SocialPostForm").then(m => m.SocialPostForm));
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SocialPost } from "@/lib/types";
import { displayImageUrl, editorialCover } from "@/lib/display-image";
import { visibleCoverUrl } from "@/lib/post-publication";
import { NOTES_CATEGORIES, coercePostCategory, collectPostTags, type NotesCategory } from "@/lib/post-taxonomy";
import { compareBookChapters } from "@/lib/book-order";
import { PIN_LIMIT } from "@/lib/pinning";

type Scope = NotesCategory;

const FILTERS: Array<{ id: NotesCategory; icon: typeof BookOpen }> = [
  { id: "Livre", icon: BookOpen },
  { id: "Réflexion humaine", icon: UserRound },
  { id: "Musique", icon: Music },
  { id: "Essais", icon: PenLine },
  { id: "Spiritualité", icon: Sparkles },
  { id: "Symbolisme", icon: Eye },
  { id: "Fictions", icon: Library },
];

function categoryOf(post: SocialPost): NotesCategory {
  const category = coercePostCategory(post);
  return NOTES_CATEGORIES.includes(category as NotesCategory) ? category as NotesCategory : "Essais";
}

export function NotesFeed({ seedPosts = [], initialCategory = "Livre" }: { seedPosts?: SocialPost[]; initialCategory?: NotesCategory }) {
  const ui = useEditionCopy();
  const language = useEditionLanguage();
  const {
    data,
    editMode,
    l,
    addSocialPost,
    updateSocialPost,
    isHydrated,
  } = usePortfolio();

  const [scope, setScope] = useState<Scope>(initialCategory);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<SocialPost | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [railIndex, setRailIndex] = useState<Scope | null>(null);
  const mobileCategoriesRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const bar = mobileCategoriesRef.current;
    if (!bar || !bar.clientWidth) return;
    const active = bar.querySelector<HTMLElement>('button[aria-pressed="true"]');
    if (!active) return;
    const offset = active.getBoundingClientRect().left - bar.getBoundingClientRect().left;
    if (offset < 0 || offset + active.offsetWidth > bar.clientWidth) {
      bar.scrollLeft += offset - (bar.clientWidth - active.offsetWidth) / 2;
    }
  }, [scope]);

  useLayoutEffect(() => {
    const saved = history.state?.feedWindow;
    if (saved?.url !== location.href || typeof saved.key !== "string") return;
    const [selection, tag] = JSON.parse(saved.key);
    if (NOTES_CATEGORIES.includes(selection)) setScope(selection);
    if (typeof tag === "string") setActiveTag(tag);
  }, []);

  const posts = useMemo(() => {
    const source = !editMode && seedPosts.length ? seedPosts : (data.socialPosts ?? []);
    const list = [...source].filter(post => post.universe !== "air").sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return (b.date || "").localeCompare(a.date || "");
    });
    return editMode ? list : list.filter((post) => post.visible !== false);
  }, [data.socialPosts, editMode, isHydrated, seedPosts]);

  const scopedPosts = useMemo(() => {
    const list = posts.filter((post) => categoryOf(post) === scope);
    return scope === "Livre" ? [...list].sort(compareBookChapters) : list;
  }, [posts, scope]);
  const tags = useMemo(() => collectPostTags(scopedPosts), [scopedPosts]);
  const visiblePosts = useMemo(() => {
    if (!activeTag) return scopedPosts;
    return scopedPosts.filter((post) =>
      (post.tags ?? []).some((tag) => tag.toLowerCase() === activeTag.toLowerCase())
    );
  }, [scopedPosts, activeTag]);

  const feed = useFeedWindow(visiblePosts.length, editMode, JSON.stringify([scope, activeTag, language]));
  const pinnedPosts = useMemo(() => {
    return [...visiblePosts]
      .filter((post) => post.pinned)
      .sort((a, b) => (b.pinnedAt || "").localeCompare(a.pinnedAt || ""))
  }, [visiblePosts]);

  const indexLabel = scope === "Livre" ? chapterNavigation(language).list : (language === "en-US" ? "Article list" : "Liste des articles");
  const articleIndex = useMemo(() => {
    const collator = new Intl.Collator(language === "en-US" ? "en" : "fr", { sensitivity: "base", numeric: true });
    const entries = scopedPosts.filter((post) => post.visible !== false).map((post) => ({
      id: post.id,
      title: ui(l(post.title).trim() || "Sans titre"),
    }));
    return scope === "Livre" ? entries : entries.sort((a, b) => collator.compare(a.title, b.title));
  }, [scopedPosts, scope, language, l, ui]);

  const count = (filter: Scope) => posts.filter((post) => categoryOf(post) === filter).length;

  const handleCreate = (values: SocialPostFormValues, replacePinnedId?: string) => {
    addSocialPost({ ...values, order: 0 }, replacePinnedId);
    setCreateOpen(false);
    setScope(categoryOf({ ...values, id: "", order: 0 }));
  };

  const handleUpdate = (values: SocialPostFormValues, replacePinnedId?: string) => {
    if (!editing) return;
    updateSocialPost(editing.id, values, replacePinnedId);
    setEditing(null);
  };

  return (
    <div onClickCapture={feed.remember} className="notes-feed-layout mx-auto grid min-w-0 max-w-[1180px] gap-4 px-3 pb-28 sm:px-6 md:gap-6 md:pb-40 lg:px-8">
      <aside className="notes-desktop-rail min-w-0">
        <nav className="universe-rail space-y-0.5" aria-label={ui("Catégories")}>
          {FILTERS.map(({id, icon: Icon}) => {
            const active = id === scope;
            const entries = posts.filter(post => categoryOf(post) === id && post.visible !== false);
            if (id === "Livre") entries.sort(compareBookChapters);
            else entries.sort((a,b) => l(a.title).localeCompare(l(b.title), language === "en-US" ? "en" : "fr", {numeric:true,sensitivity:"base"}));
            const expanded = railIndex === id;
            return <div key={id} onMouseEnter={() => setRailIndex(id)} onMouseLeave={() => setRailIndex(current => current === id ? null : current)}
              onFocus={() => setRailIndex(id)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setRailIndex(current => current === id ? null : current); }}>
              <button type="button" aria-pressed={active} onClick={() => {setScope(id);setActiveTag(null);setRailIndex(id);}}
                className={`flex w-full min-h-10 items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors ${active?"bg-white/15 text-white":"text-white/75 hover:bg-white/10 hover:text-white"}`}>
                <span className="inline-flex min-w-0 items-center gap-2"><Icon className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden/><span translate="no">{ui(notesLabel(id, language))}</span></span>
                <span className="text-[11px] tabular-nums text-white/40">{count(id)}</span>
              </button>
              {expanded && entries.length>0 && <div className="ml-3 max-h-[45vh] overflow-y-auto overscroll-contain border-l border-cyan-100/15 py-1 pl-2">
                {entries.map(post => <Link key={post.id} href={`/notes/${post.id}`} prefetch={false} className="block rounded-lg px-2 py-1.5 text-xs leading-snug text-white/65 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-cyan-200">{ui(l(post.title).trim() || "Sans titre")}</Link>)}
              </div>}
            </div>;
          })}
        </nav>
      </aside>
      <nav ref={mobileCategoriesRef} aria-label={ui("Catégories")} className="notes-mobile-categories section-menu-bar mt-3 min-w-0 lg:mx-auto lg:w-fit lg:max-w-full">
        {FILTERS.map(({ id, icon: Icon }) => {
          const active = id === scope;
          return <button key={id} type="button" aria-pressed={active}
            onClick={() => { setScope(id); setActiveTag(null); }}
            className={`inline-flex min-h-10 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] transition-colors ${active ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/10 hover:text-white"}`}>
            <Icon className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
            <span translate="no">{ui(notesLabel(id, language))}</span>
            <span className="text-[11px] tabular-nums text-white/40">{count(id)}</span>
            {editMode && <span className="text-[11px] tabular-nums text-cyan-100/70">{posts.filter(post => post.pinned && categoryOf(post) === id).length}/{PIN_LIMIT}</span>}
          </button>;
        })}
      </nav>

      <section className="mx-auto w-full min-w-0 max-w-[760px]">
        <div className="notes-mobile-toolbar">
        {articleIndex.length > 0 ? (
          <details key={scope} className="notes-mobile-index card-section-index" data-section-tone="notes">
            <summary><span><List size={14} aria-hidden /></span>{indexLabel} ({articleIndex.length})<ChevronDown size={14} aria-hidden /></summary>
            <nav aria-label={indexLabel} className="max-h-64 overflow-y-auto overscroll-contain">
              {articleIndex.map(({ id, title }) => <Link key={id} href={`/notes/${id}`} className="block rounded-md px-2 py-1.5 text-sm leading-snug text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-200">{title}</Link>)}
            </nav>
          </details>
        ) : null}
        <div data-site-tools-slot className="site-tools-slot notes-feed-tools-slot" />
        </div>
        {pinnedPosts.length > 0 ? (
          <div className="mb-7">
            <p className="mb-3 text-[10px] uppercase tracking-[0.24em] text-cyan-100/50">{ui("Posts épinglés")}</p>
            <div className="grid grid-cols-2 gap-2">
              {pinnedPosts.map((post) => {
                const title = l(post.title).trim() || "Sans titre";
                const subtitle = post.subtitle ? l(post.subtitle).trim() : "";
                const visual = visibleCoverUrl(post)
                  || (post.featuredEmbed?.type === "image" ? post.featuredEmbed.url : null)
                  || (post.fileKind === "image" ? post.fileUrl : null);
                return (
                  <Link key={post.id} href={`/notes/${post.id}`} onClick={event => { if (editMode) { event.preventDefault(); setEditing(post); } }} className="flex aspect-square min-w-0 flex-col items-stretch gap-2 rounded-2xl border border-white/10 bg-[rgba(3,16,20,0.72)] p-2 shadow-xl backdrop-blur-xl transition hover:border-cyan-100/25 sm:aspect-auto sm:flex-row sm:items-center sm:gap-3">
                    <span className="relative h-16 w-full shrink-0 overflow-hidden rounded-xl bg-black/40 sm:h-14 sm:w-24">
                      {visual ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={editorialCover(displayImageUrl(visual, 256), 320)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      ) : null}
                    </span>
                    <span className="flex min-h-0 min-w-0 flex-1 flex-col">
                      <span className="entry-title entry-title--card entry-title--plain line-clamp-2 break-words !text-sm sm:!text-base">{ui(title)}</span>
                      {subtitle ? <span className="entry-subtitle entry-subtitle--mini line-clamp-2 break-words">{ui(subtitle)}</span> : null}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        ) : editMode ? (
          <p className="mb-7 text-xs text-zinc-500">{language === "en-US" ? "No pinned posts in this category." : "Aucune publication épinglée dans cette catégorie."}</p>
        ) : null}
        <header className="mb-7 flex min-w-0 flex-col gap-4 border-b border-white/[0.07] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-cyan-100/50">{ui(" Publications ")}</p>
            <h2 className="mt-1 break-words text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              {ui(activeTag ? `#${(activeTag === "Livre" || (language === "en-US" && activeTag === "Book")) ? notesLabel("Livre",language) : activeTag}` : notesLabel(scope, language))}
            </h2>
            {activeTag ? (
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                className="mt-2 text-xs text-zinc-500 underline-offset-4 hover:text-zinc-200 hover:underline"
              >{ui(" Effacer le filtre ")}</button>
            ) : null}
          </div>

          {editMode && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-cyan-100/20 bg-cyan-100/[0.07] px-4 py-2 text-sm text-cyan-50 transition hover:bg-cyan-100/[0.13]"
            >
              <Plus className="h-4 w-4" />{ui(" Nouveau post ")}</button>
          )}
        </header>

        {visiblePosts.length > 0 ? (
          <div className="space-y-5">
            {visiblePosts.slice(0, feed.size).map((post, index) => (
              <Fragment key={post.id}>
                <SocialPostCard
                  post={post}
                  index={index}
                  onEdit={setEditing}
                  onCategoryClick={() => {
                    setScope(categoryOf(post));
                    setActiveTag(null);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onTagClick={(tag) => {
                    setActiveTag(tag);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
              </Fragment>
            ))}
          {feed.size < visiblePosts.length && <div ref={feed.end} className="relative !mt-0 h-0" />}
          </div>
        ) : (
          <div className="rounded-[1.6rem] border border-white/[0.08] bg-white/[0.025] p-8 text-center backdrop-blur-xl sm:p-12">
            <p className="text-sm text-zinc-400">
              {ui(editMode
                ? "Aucune publication ici. Utilise « Nouveau post » pour commencer."
                : "Aucune publication pour le moment.")}
            </p>
          </div>
        )}
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent size="form" className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{ui("Nouveau post")}</DialogTitle>
          </DialogHeader>
          <SocialPostForm
            onSubmit={handleCreate}
            onCancel={() => setCreateOpen(false)}
            submitLabel="Publier"
          />
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent size="form" className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{ui("Modifier le post")}</DialogTitle>
          </DialogHeader>
          {editing ? (
            <SocialPostForm
              key={editing.id}
              initial={editing}
              onSubmit={handleUpdate}
              onCancel={() => setEditing(null)}
              submitLabel={editing.visible === false ? "Publier" : "Enregistrer"}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      <SectionDock label={ui("Catégories Notes")} desktopHidden>
        {FILTERS.map((item) => {
          const active = item.id === scope;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setScope(item.id);
                setActiveTag(null);
              }}
              className={`dock-pill${active ? " is-on" : ""}`}
              aria-pressed={active}
              title={`${ui(notesLabel(item.id, language))} · ${count(item.id)}`}
            >
              <Icon aria-hidden />
              <span translate="no">{ui(notesLabel(item.id, language))}</span>
            </button>
          );
        })}
      </SectionDock>
      <AirTagTicker
        tagLabel={tag => (tag === "Livre" || (language === "en-US" && tag === "Book")) ? notesLabel("Livre",language) : tag}
        tags={tags}
        activeTag={activeTag}
        onClear={() => setActiveTag(null)}
        onToggle={(tag) => {
          setActiveTag((current) => current?.toLocaleLowerCase("fr") === tag.toLocaleLowerCase("fr") ? null : tag);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </div>
  );
}
