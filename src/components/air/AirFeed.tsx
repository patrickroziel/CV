"use client";
import { ScopeHeader, ScopeNavigation } from "./ScopeNavigation";
import { getScopeCatalog, inScopeView, ordinalPost, scopeCollectionOf, scopeCopy, type ScopeView } from "@/lib/scope";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";
import Link from "@/components/i18n/EditionLink";
import { useMemo, useState, Fragment } from "react";
import { ArrowUpRight, Cloud, FilePlus2, Pencil, Pin, Trash2 } from "lucide-react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { SocialPostForm, type SocialPostFormValues } from "@/components/medias/SocialPostForm";
import { PostActions } from "@/components/medias/PostActions";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { stripHtml } from "@/lib/sanitize-html";
import { getNoteSharePhoto } from "@/lib/notes-preview-image";
import { coverMotionUrl } from "@/lib/cover-motion";
import { isTeaserPost, TEASER_PUBLIC_LINE } from "@/lib/post-publication";
import { displayImageUrl } from "@/lib/display-image";
import { isHeldMediaUrl } from "@/lib/blob-upload";
import { WorkInProgress } from "@/components/media/WorkInProgress";
import { CoverMotion } from "@/components/media/CoverMotion";
import { SectionHeading } from "@/components/layout/SectionHeading";
import { UniversesWidget } from "@/components/notes/UniversesWidget";
import { AirTagTicker } from "@/components/air/AirTagTicker";
import { SectionDock } from "@/components/layout/SectionDock";
import { AirSeriesLine, airPartAnchor } from "@/components/air/AirArticle";
import { collectPostTags } from "@/lib/post-taxonomy";
import type { SocialPost } from "@/lib/types";

function partTitles(html: string) {
  const titles: { label: string; index: number }[] = [];
  const pattern = /<h2\b[^>]*>([\s\S]*?)<\/h2>/gi;
  let index = 0;
  for (const match of html.matchAll(pattern)) {
    const text = stripHtml(match[1] ?? "").replace(/\s+/g, " ").trim();
    if (text && text.toLocaleLowerCase("fr") !== "titre de la partie") titles.push({ label: text, index });
    index += 1;
  }
  return titles;
}

function previewText(html: string) {
  const prose = html.replace(/<h2\b[^>]*>[\s\S]*?<\/h2>/gi, " ");
  const text = stripHtml(prose)
    .replace(/\[\[MEDIA:[a-zA-Z0-9_-]{8,80}\]\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= 420) return text;
  const window = text.slice(0, 420);
  const space = window.lastIndexOf(" ");
  return (space > 220 ? window.slice(0, space) : window).trimEnd();
}

function AirCardParts({ postId, parts }: { postId: string; parts: { label: string; index: number }[] }) {
  const ui = useEditionCopy();
  const [open, setOpen] = useState<number[]>([]);
  if (!parts.length) return null;
  return (
    <div className="air-card-parts">
      {parts.map((part, order) => {
        const n = part.index + 1;
        const href = `/air/${postId}#${airPartAnchor(postId, part.index)}`;
        if (order < 2 || open.includes(part.index)) {
          return (
            <Link key={part.index} href={href} className="air-card-part" title={ui(`Partie ${n}. ${part.label}`)}>
              <span className="air-part-num">{ui(n)}</span>
              <span className="air-card-part-name">{ui(part.label)}</span>
            </Link>
          );
        }
        return (
          <button key={part.index} type="button" className="air-card-dot" title={ui(`Afficher la partie ${n}`)} aria-label={ui(`Afficher la partie ${n}. ${part.label}`)} onClick={() => setOpen((current) => [...current, part.index])}>
            {ui(n)}
          </button>
        );
      })}
    </div>
  );
}

export function AirFeed({ seedPosts = [], view }: { seedPosts?: SocialPost[]; view?:ScopeView }) {
  const ui = useEditionCopy();
  const { data, editMode, l, locale, addSocialPost, updateSocialPost, removeSocialPost, isHydrated } = usePortfolio();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<SocialPost | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [independentOnly,setIndependentOnly]=useState(false);
  const [scope, setScope] = useState("Tout");
  const [pinnedSeries, setPinnedSeries] = useState<string | null>(null);
  const lang=locale==="en"?"en":"fr";
  const copy=scopeCopy[lang];
  const catalog=getScopeCatalog(data.scopeCatalog);
  const seriesName = (post: SocialPost) => (post.subtitle ? l(post.subtitle).trim() : "");
  const posts = useMemo(() => {
    const source = !editMode && seedPosts.length ? seedPosts : (data.socialPosts ?? []);
    return source
      .filter(p => p.universe === "air" && (editMode || p.visible !== false) && inScopeView(p,view,data.scopeCatalog))
      .sort(view && "collection" in view ? ordinalPost : (a,b) => a.order - b.order || b.date.localeCompare(a.date));
  }, [data.socialPosts, data.scopeCatalog, editMode, isHydrated, seedPosts, view]);
  const series = useMemo(() => {
    const seen = new Map<string, string>();
    for (const post of posts) {
      if(view || scopeCollectionOf(post))continue;
      const name = seriesName(post);
      const key = name.toLocaleLowerCase("fr");
      if (name && !seen.has(key)) seen.set(key, name);
    }
    return [...seen.values()];
  }, [posts, l, view]);
  const scopedPosts = useMemo(
    () => (scope === "Tout" ? posts : posts.filter((post) => seriesName(post).toLocaleLowerCase("fr") === scope.toLocaleLowerCase("fr"))),
    [posts, scope, l]
  );
  const visiblePosts = useMemo(() => {
    const filtered=independentOnly ? scopedPosts.filter(post=>!scopeCollectionOf(post)) : scopedPosts;
    if (!activeTag) return filtered;
    const key = activeTag.toLocaleLowerCase("fr");
    return filtered.filter((post) => (post.tags ?? []).some((tag) => tag.trim().toLocaleLowerCase("fr") === key));
  }, [scopedPosts, activeTag, independentOnly]);
  const collectionLabel=(post:SocialPost)=>l(catalog.collections.find(c=>c.id===scopeCollectionOf(post))?.title).trim() || seriesName(post);
  const tags = useMemo(() => collectPostTags(posts), [posts]);
  const pinnedPosts = useMemo(() => {
    return [...visiblePosts]
      .filter((post) => post.pinned)
      .sort((a, b) => (b.pinnedAt || "").localeCompare(a.pinnedAt || ""))
      .slice(0, 6);
  }, [visiblePosts]);
  const scopeCount = scope === "Tout" ? posts.length : posts.filter((post) => seriesName(post).toLocaleLowerCase("fr") === scope.toLocaleLowerCase("fr")).length;
  const defaultScope=view && ("rubric" in view?{rubricId:view.rubric}:"work" in view?{workId:view.work,rubricId:catalog.works.find(w=>w.id===view.work)?.rubricId}:{collectionId:view.collection,rubricId:catalog.collections.find(c=>c.id===view.collection)?.rubricId});
  const publish = (values: SocialPostFormValues) => {
    if (editing) updateSocialPost(editing.id,{...values,universe:"air"});
    else addSocialPost({...values,universe:"air",order:0});
    setCreateOpen(false); setEditing(null);
  };
  return <div className="mx-auto grid min-w-0 max-w-[1180px] gap-5 px-3 pb-28 sm:px-6 md:grid-cols-[220px_minmax(0,1fr)] md:gap-10 md:pb-40 lg:grid-cols-[220px_minmax(0,760px)] lg:gap-16 lg:px-8">
    <aside className="min-w-0"><div className="universe-rail">
      <SectionHeading as={view ? "h2" : "h1"} title={ui("Scope")}>{ui("Décryptages, récits et analyses.")}</SectionHeading>
      <ScopeNavigation catalog={catalog} locale={lang}/>
      <nav className="mt-7 hidden space-y-0.5 md:block" aria-label={ui("Séries Scope")}>
        {series.map((name) => {
          const key = name.toLocaleLowerCase("fr");
          const active = scope.toLocaleLowerCase("fr") === key;
          const episodes = posts
            .filter((post) => seriesName(post).toLocaleLowerCase("fr") === key)
            .sort((a, b) => {
              const number = (post: SocialPost) => Number(post.episode?.replace(/\D/g, "")) || 999;
              return number(a) - number(b) || b.date.localeCompare(a.date);
            });
          const pinned = pinnedSeries?.toLocaleLowerCase("fr") === key;
          return (
            <div key={name} className="group/series w-full">
              <button
                type="button"
                onClick={() => { setScope(active ? "Tout" : name); setActiveTag(null); setPinnedSeries(pinned ? null : name); }}
                aria-expanded={pinned}
                aria-label={ui(`${name}, ${episodes.length} article${episodes.length > 1 ? "s" : ""}`)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors ${active ? "bg-white/[0.12] text-white" : "text-white/70 hover:bg-white/[0.08] hover:text-white"}`}
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Cloud className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  <span className="break-words">{ui(name)}</span>
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-white/40">{ui(episodes.length)}</span>
              </button>
              <div className={`mt-1 space-y-0.5 pl-2 ${pinned ? "block" : "hidden group-hover/series:block"}`}>
                {episodes.map((post) => {
                  const title = l(post.title).trim() || "Sans titre";
                  const episode = post.episode?.trim().replace(/^épisode\s+/i, "");
                  return (
                    <Link key={post.id} href={`/air/${post.id}`} title={ui(title)} className="flex min-w-0 items-center gap-2 rounded-lg px-1.5 py-1 text-white/80 hover:bg-white/10 hover:text-white">
                      {episode ? <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#305080] px-1 text-[10px] font-semibold tabular-nums text-white ring-1 ring-white/30">{ui(episode)}</span> : null}
                      <span className="min-w-0 flex-1 truncate text-xs">{ui(title)}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
      <UniversesWidget current="air" />
    </div>
    {series.length>0&&<div className="mt-3 md:hidden">
      <nav className="section-menu-bar" aria-label={ui("Séries Scope")}>
        {series.map((name) => {
          const key = name.toLocaleLowerCase("fr");
          const active = scope.toLocaleLowerCase("fr") === key;
          const episodes = posts.filter((post) => seriesName(post).toLocaleLowerCase("fr") === key);
          return (
            <button
              key={name}
              type="button"
              onClick={() => { setScope(active ? "Tout" : name); setActiveTag(null); setPinnedSeries(pinnedSeries?.toLocaleLowerCase("fr") === key ? null : name); }}
              aria-expanded={pinnedSeries?.toLocaleLowerCase("fr") === key}
              aria-label={ui(`${name}, ${episodes.length} article${episodes.length > 1 ? "s" : ""}`)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors ${active ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
            >
              <Cloud className="h-3.5 w-3.5 shrink-0 opacity-70" />
              <span className="max-w-[14rem] truncate">{ui(name)}</span>
              <span className="text-[11px] tabular-nums text-white/40">{ui(episodes.length)}</span>
            </button>
          );
        })}
      </nav>
      {pinnedSeries ? (
        <div className="mt-2 flex gap-1 overflow-x-auto px-1">
          {posts
            .filter((post) => seriesName(post).toLocaleLowerCase("fr") === pinnedSeries.toLocaleLowerCase("fr"))
            .sort((a, b) => {
              const number = (post: SocialPost) => Number(post.episode?.replace(/\D/g, "")) || 999;
              return number(a) - number(b) || b.date.localeCompare(a.date);
            })
            .map((post) => {
              const title = l(post.title).trim() || "Sans titre";
              const episode = post.episode?.trim().replace(/^épisode\s+/i, "");
              return (
                <Link key={post.id} href={`/air/${post.id}`} title={ui(title)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs text-white/80 hover:text-white">
                  {episode ? <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#305080] px-1 text-[10px] font-semibold tabular-nums text-white">{ui(episode)}</span> : null}
                  <span className="max-w-[12rem] truncate">{ui(title)}</span>
                </Link>
              );
            })}
        </div>
      ) : null}
    </div>}
    </aside>
    <section aria-label="Scope" className="min-w-0">
    {view&&<ScopeHeader catalog={catalog} locale={lang} view={view}/>}
    {pinnedPosts.length > 0 ? (
      <div className="mb-4">
        <p className="mb-2 text-[10px] uppercase tracking-[0.24em] text-white/50">{ui("Articles épinglés")}</p>
        <div className="grid grid-cols-2 gap-2">
          {pinnedPosts.map((post) => {
            const title = l(post.title).trim() || "Sans titre";
            const photo = post.coverSource === "wip" ? null : getNoteSharePhoto(post);
            return (
              <Link key={post.id} href={`/air/${post.id}`} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-white/15 bg-white/[0.06] p-2">
                <span className="relative h-20 overflow-hidden rounded-xl bg-black/30 sm:h-24">
                  {photo && !isHeldMediaUrl(photo) ? <img src={displayImageUrl(photo, 320)} alt="" className="h-full w-full object-cover" /> : null}
                </span>
                <span className="entry-title entry-title--card entry-title--plain line-clamp-2 !text-[0.82rem]">{ui(title)}</span>
                {post.articleSubtitle ? <span className="entry-subtitle entry-subtitle--mini line-clamp-2">{l(post.articleSubtitle).trim()}</span> : null}
              </Link>
            );
          })}
        </div>
      </div>
    ) : null}
    <div className="mb-4 flex min-w-0 flex-wrap items-end justify-between gap-3 pb-1 md:mb-8 md:gap-4 md:pb-2">
      <div><p className="text-[10px] font-semibold uppercase tracking-[.23em] text-white/55">{ui("Journal / Scope")}</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight text-white drop-shadow-sm md:mt-2 md:text-3xl">{ui(activeTag ? `#${activeTag}` : scope === "Tout" ? "Articles & décryptages" : scope)}{!activeTag && scope !== "Tout" ? <span className="ml-3 align-middle text-base font-medium text-white/60">{ui(scopeCount)}{ui(" article")}{ui(scopeCount > 1 ? "s" : "")}</span> : null}</h2></div>
      {view && "rubric" in view && posts.length>0 && <button type="button" aria-pressed={independentOnly} onClick={()=>setIndependentOnly(value=>!value)} className="rounded-full border border-sky-200/20 bg-white/[0.07] px-3 py-1.5 text-sm hover:bg-white/15">{copy.independent}</button>}
      {editMode && <button onClick={()=>setCreateOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 py-2 text-sm text-white backdrop-blur-md"><FilePlus2 className="h-4 w-4"/>{ui("Nouvel article")}</button>}
    </div>
    {visiblePosts.length ? <div className="space-y-6">
      {visiblePosts.map((post, index) => { const photo=post.coverSource === "wip" ? null : getNoteSharePhoto(post);const title=l(post.title)||"Sans titre";
        const teaser = isTeaserPost(post);
        const parts = teaser ? [] : partTitles(l(post.description));
        const excerpt = teaser ? TEASER_PUBLIC_LINE : previewText(l(post.description));
        const seriesLabel = [collectionLabel(post), post.episode?.trim() ? `${lang==="en"?"Episode":"Épisode"} ${post.episode.trim().replace(/^épisode\s+/i, "")}` : ""].filter(Boolean).join(" · ");
        const lead = post.articleSubtitle ? l(post.articleSubtitle).trim() : "";
        return <Fragment key={post.id}>
        <article className="air-surface overflow-hidden rounded-[1.35rem] border backdrop-blur-2xl transition-colors">
          <div className="group entry-preview relative aspect-[3/2] overflow-hidden bg-gradient-to-br from-sky-900/20 to-sky-700/10 sm:aspect-[16/9] lg:aspect-[16/7]">
            {post.coverSource === "wip" ? (
              <WorkInProgress className="blob-wip--fill" />
            ) : coverMotionUrl(post) ? (
              <CoverMotion videoUrl={coverMotionUrl(post)!} posterUrl={photo && !isHeldMediaUrl(photo) ? photo : null} mediaClassName="transition-transform duration-700 group-hover:scale-105" />
            ) : photo ? (
              isHeldMediaUrl(photo) ? <WorkInProgress className="absolute inset-0" /> : <img src={displayImageUrl(photo, 1200)} alt={ui(title)} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
            ) : <span className="flex h-full items-center justify-center text-7xl font-light text-white/15">{ui("Scope.")}</span>}
            <Link href={`/air/${post.id}`} className="absolute inset-0 z-[1]" aria-label={ui(title)} />
            <div className="pointer-events-none">
              {seriesLabel ? (
                <div className="air-cover-series">
                  <AirSeriesLine label={ui(seriesLabel)} />
                </div>
              ) : null}
              <div className="entry-cover-copy">
                <p className="text-[10px] uppercase tracking-[.2em] text-white/70">{ui(post.date)}</p>
                <h3 className="entry-title entry-title--card mt-1 line-clamp-3">{ui(title)}</h3>
                {lead ? <p className="entry-subtitle entry-subtitle--card line-clamp-2">{ui(lead)}</p> : null}
              </div>
            </div>
          </div>
          <div className="p-4 sm:p-6">
            <AirCardParts postId={post.id} parts={parts} />
            <Link href={`/air/${post.id}`} className="block">
              {excerpt ? <p className="mt-3 line-clamp-4 break-words text-sm leading-6 text-white/75">{ui(excerpt)}</p> : null}
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-sky-200">{ui("Lire l’article ")}<ArrowUpRight className="h-4 w-4"/></span>
            </Link>
          </div>
          <div className="border-t border-white/15 px-5 py-4">
            <PostActions postId={post.id} title={ui(title)} visible={post.visible !== false} sharePath="/air" commentLink={`/air/${post.id}#commenter`} />
          </div>
          {editMode && <div className="flex gap-2 border-t border-white/10 px-5 py-3">
            <button className="inline-flex items-center gap-1 text-xs text-white/70" onClick={() => {
              if (post.pinned) {
                updateSocialPost(post.id, { pinned: false, pinnedAt: null });
                return;
              }
              const pinnedCount = (data.socialPosts ?? []).filter((item) => item.universe === "air" && item.pinned && item.id !== post.id).length;
              if (pinnedCount >= 6) {
                window.alert("Six articles Scope sont déjà épinglés.");
                return;
              }
              updateSocialPost(post.id, { pinned: true, pinnedAt: new Date().toISOString() });
            }}><Pin className={`h-3.5 w-3.5 ${post.pinned ? "text-sky-200" : ""}`} /> {ui(post.pinned ? "Retirer l’épingle" : "Épingler")}</button>
            <button className="inline-flex items-center gap-1 text-xs text-white/70" onClick={()=>setEditing(post)}><Pencil className="h-3.5 w-3.5"/>{ui(" Modifier")}</button>
            <button className="inline-flex items-center gap-1 text-xs text-red-300" onClick={()=>{if(window.confirm("Supprimer cet article AIR ?"))removeSocialPost(post.id)}}><Trash2 className="h-3.5 w-3.5"/>{ui(" Supprimer")}</button>
          </div>}
        </article>
        </Fragment>;
      })}
    </div> : <div className="air-surface rounded-2xl border p-10 text-center backdrop-blur-xl">
      <p className="text-[10px] uppercase tracking-[.2em] text-white/50">{ui(activeTag || scope !== "Tout" ? "Sélection" : "À suivre")}</p>
      <h3 className="mt-3 text-xl text-white">{view && posts.length===0 ? copy.empty : ui(activeTag || scope !== "Tout" || independentOnly ? "Aucun article dans cette sélection." : "Les premiers articles prennent forme.")}</h3>
      {!view && !activeTag && scope === "Tout" ? <p className="mt-3 text-sm text-white/70">{ui("Ici paraîtront mes décryptages, expériences et observations.")}</p> : null}
    </div>}
    <Dialog open={createOpen || !!editing} onOpenChange={v=>{if(!v){setCreateOpen(false);setEditing(null)}}}>
      <DialogContent size="form" className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{ui(editing?"Modifier un article AIR":"Nouvel article AIR")}</DialogTitle></DialogHeader>
      <SocialPostForm key={editing?.id ?? "new-air"} universe="air" initial={editing ?? undefined} defaultScope={defaultScope}
        onSubmit={publish} onCancel={()=>{setCreateOpen(false);setEditing(null)}} submitLabel={editing?"Enregistrer":"Publier"} />
      </DialogContent>
    </Dialog>
    </section>
    {series.length>0&&<SectionDock label={ui("Séries Scope")}>
      {series.map((name) => {
        const key = name.toLocaleLowerCase("fr");
        const active = scope.toLocaleLowerCase("fr") === key;
        const total = posts.filter((post) => seriesName(post).toLocaleLowerCase("fr") === key).length;
        return (
          <button
            key={name}
            type="button"
            className={`dock-pill${active ? " is-on" : ""}`}
            aria-pressed={active}
            title={ui(`${name}, ${total}`)}
            onClick={() => {
              setScope(active ? "Tout" : name);
              setActiveTag(null);
            }}
          >
            <Cloud aria-hidden />
            <span>{ui(name)}</span>
          </button>
        );
      })}
    </SectionDock>}
    <AirTagTicker
      tags={tags}
      activeTag={activeTag}
      onClear={() => setActiveTag(null)}
      onToggle={(tag) => setActiveTag((current) => current?.toLocaleLowerCase("fr") === tag.toLocaleLowerCase("fr") ? null : tag)}
    />
  </div>;
}
