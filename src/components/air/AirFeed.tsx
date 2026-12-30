"use client";
import { PublicationPaths } from "@/components/i18n/EditionLink";
import { usePublicationStream } from "@/components/medias/usePublicationStream";
import { ScopeHeader, ScopeNavigation, type ScopeNavEntry } from "./ScopeNavigation";
import { PublicationIndexToolbar } from "@/components/shared/PublicationIndexToolbar";
import { PinnedPublicationCard } from "@/components/shared/PinnedPublicationCard";
import { openCardSurface } from "@/components/shared/openCardSurface";
import { getScopeCatalog, inScopeView, ordinalPost, scopeCollectionOf, scopeCopy, type ScopeView, scopeSeriesLabel, scopeRubricOf, scopeViewPath } from "@/lib/scope";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";
import Link, {useEditionLanguage} from "@/components/i18n/EditionLink";
import { useFeedWindow } from "@/components/medias/useFeedWindow";
import { useLayoutEffect, useMemo, useState, Fragment } from "react";
import { ArrowUpRight, FilePlus2, Pencil, Pin, Trash2 } from "lucide-react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import dynamic from "next/dynamic";
import type { SocialPostFormValues } from "@/components/medias/SocialPostForm";
const SocialPostForm = dynamic(() => import("@/components/medias/SocialPostForm").then(m => m.SocialPostForm));
import { PostActions } from "@/components/medias/PostActions";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PublicationCardBody } from "@/components/medias/PublicationCardBody";
import { getNoteSharePhoto } from "@/lib/notes-preview-image";
import { coverMotionUrl } from "@/lib/cover-motion";
import { isTeaserPost, TEASER_PUBLIC_LINE } from "@/lib/post-publication";
import { displayImageUrl, coverCandidates } from "@/lib/display-image";
import { isHeldMediaUrl } from "@/lib/blob-upload";
import { WorkInProgress } from "@/components/media/WorkInProgress";
import { CoverMotion } from "@/components/media/CoverMotion";
import { UniversesWidget } from "@/components/notes/UniversesWidget";
import { AirTagTicker } from "@/components/air/AirTagTicker";
import { collectPostTags } from "@/lib/post-taxonomy";
import type { SocialPost } from "@/lib/types";
import { choosePinToReplace } from "@/components/medias/pin-choice";
import { PIN_LIMIT } from "@/lib/pinning";
import { scopeRubrics } from "@/lib/scope";

export function AirFeed({ seedPosts = [], navigationEntries = [], view }: { seedPosts?: SocialPost[]; navigationEntries?:ScopeNavEntry[]; view?:ScopeView }) {
  const ui = useEditionCopy();
  const { data, editMode, l, locale, addSocialPost, updateSocialPost, removeSocialPost, isHydrated } = usePortfolio();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<SocialPost | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [independentOnly,setIndependentOnly]=useState(false);
  const lang=locale==="en"?"en":"fr";
  const copy=scopeCopy[lang];
  const catalog=getScopeCatalog(data.scopeCatalog);
  useLayoutEffect(() => {
    const saved = history.state?.feedWindow;
    if (saved?.url !== location.href || typeof saved.key !== "string") return;
    const [selection, tag] = JSON.parse(saved.key);
    if (typeof selection === "boolean") setIndependentOnly(selection);
    if (typeof tag === "string") setActiveTag(tag);
  }, []);

  const editionLanguage=useEditionLanguage();
  const stream=usePublicationStream("scope", editionLanguage, editMode, seedPosts);
  const posts = useMemo(() => {
    const source = !editMode && (seedPosts.length || stream.posts.length) ? [...stream.posts,...seedPosts] : (data.socialPosts ?? []);
    return source
      .filter(p => p.universe === "air" && (editMode || p.visible !== false) && inScopeView(p,view,data.scopeCatalog))
      .sort(view && "collection" in view ? ordinalPost : (a,b) => a.order - b.order || b.date.localeCompare(a.date));
  }, [stream.posts, data.socialPosts, data.scopeCatalog, editMode, isHydrated, seedPosts, view]);
  const visiblePosts = useMemo(() => {
    const filtered=independentOnly ? posts.filter(post=>!scopeCollectionOf(post)) : posts;
    if (!activeTag) return filtered;
    const key = activeTag.toLocaleLowerCase("fr");
    return filtered.filter((post) => (post.tags ?? []).some((tag) => tag.trim().toLocaleLowerCase("fr") === key));
  }, [posts, activeTag, independentOnly]);
  const tags = useMemo(() => collectPostTags(posts), [posts]);
  const feed = useFeedWindow(visiblePosts.length, editMode, JSON.stringify([independentOnly, activeTag, lang, view]));
  const pinnedPosts = useMemo(() => {
    return [...visiblePosts]
      .filter((post) => post.pinned)
      .sort((a, b) => (b.pinnedAt || "").localeCompare(a.pinnedAt || ""))
  }, [visiblePosts]);
  const railEntries = editMode ? (data.socialPosts ?? []).filter(p=>p.universe==="air" && p.visible!==false).map(p=>({id:p.id,title:ui(l(p.title).trim()||"Sans titre"),rubric:scopeRubricOf(p)})) : navigationEntries;
  const articleIndex=visiblePosts.filter(p=>p.visible!==false).map(p=>({id:p.id,title:ui(l(p.title).trim()||"Sans titre")}));
  if(!view || !("collection" in view)) articleIndex.sort((a,b)=>a.title.localeCompare(b.title,lang,{numeric:true,sensitivity:"base"}));
  const defaultScope=view && ("rubric" in view?{rubricId:view.rubric}:"work" in view?{workId:view.work,rubricId:catalog.works.find(w=>w.id===view.work)?.rubricId}:{collectionId:view.collection,rubricId:catalog.collections.find(c=>c.id===view.collection)?.rubricId});
  const publish = (values: SocialPostFormValues, replacePinnedId?: string) => {
    if (editing) updateSocialPost(editing.id,{...values,universe:"air"},replacePinnedId);
    else addSocialPost({...values,universe:"air",order:0},replacePinnedId);
    setCreateOpen(false); setEditing(null);
  };
  return <PublicationPaths.Provider value={stream.links}><div onClickCapture={feed.remember} className="scope-feed-layout mx-auto grid min-w-0 max-w-[1180px] gap-4 px-3 pb-28 sm:px-6 md:gap-6 md:pb-40 lg:px-8">
    <ScopeNavigation catalog={catalog} locale={lang} view={view} entries={railEntries}/>
    <section aria-label="Scope" className="mx-auto w-full min-w-0 max-w-[760px]">
    {!view&&<h1 className="sr-only">Scope</h1>}
    <PublicationIndexToolbar entries={articleIndex} label={ui("Liste des articles")} route="/air" tone="air" selectionKey={JSON.stringify([view,activeTag,independentOnly])} />
    {view&&<ScopeHeader catalog={catalog} locale={lang} view={view}/>}
    {editMode && <p className="mb-2 text-xs text-white/60">{view && "rubric" in view ? `${(data.socialPosts ?? []).filter(post => post.pinned && post.universe === "air" && scopeRubricOf(post) === view.rubric).length}/${PIN_LIMIT} ${lang === "en" ? "pinned in this category" : "épinglés dans cette catégorie"}` : scopeRubrics.map(rubric => `${copy[rubric]} ${(data.socialPosts ?? []).filter(post => post.pinned && post.universe === "air" && scopeRubricOf(post) === rubric).length}/${PIN_LIMIT}`).join(" · ")}</p>}
    {pinnedPosts.length > 0 ? (
      <div className="mb-4">
        <p className="mb-2 text-[10px] uppercase tracking-[0.24em] text-white/50">{ui("Articles épinglés")}</p>
        <div className="grid grid-cols-2 gap-2">
          {pinnedPosts.map((post) => {
            const title = l(post.title).trim() || "Sans titre";
            const photo = post.coverSource === "wip" ? null : getNoteSharePhoto(post);
            const subtitle=post.articleSubtitle ? l(post.articleSubtitle).trim() : "";
            return <PinnedPublicationCard key={post.id} href={`/air/${post.id}`} title={ui(title)} subtitle={subtitle ? ui(subtitle) : undefined}
              imageUrl={photo && !isHeldMediaUrl(photo) ? displayImageUrl(photo,320) : null} onEdit={editMode ? ()=>setEditing(post) : undefined} tone="air" />;
          })}
        </div>
      </div>
    ) : null}
    <div className="mb-4 flex min-w-0 flex-wrap items-end justify-between gap-3 pb-1 md:mb-8 md:gap-4 md:pb-2">
      <div><h2 className={activeTag?"text-xl font-semibold tracking-tight text-white md:text-3xl":"sr-only"}>{ui(activeTag ? `#${activeTag}` : "Articles & décryptages")}</h2>
        {(view || activeTag || independentOnly) && <Link href="/air" className="inline-block text-xs text-sky-200/85 underline underline-offset-4">{lang==="fr"?"Retour au fil général":"Back to all articles"} ↗</Link>}
      </div>
      {view && "rubric" in view && posts.length>0 && <button type="button" aria-pressed={independentOnly} onClick={()=>setIndependentOnly(value=>!value)} className="rounded-full border border-sky-200/20 bg-white/[0.07] px-3 py-1.5 text-sm hover:bg-white/15">{copy.independent}</button>}
      {editMode && <button onClick={()=>setCreateOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 py-2 text-sm text-white backdrop-blur-md"><FilePlus2 className="h-4 w-4"/>{ui("Nouvel article")}</button>}
    </div>
    {visiblePosts.length ? <div className="space-y-6">
      {visiblePosts.slice(0, feed.size).map((post, index) => { const photo=post.coverSource === "wip" ? null : getNoteSharePhoto(post);const title=l(post.title)||"Sans titre";
        const teaser = isTeaserPost(post);
        const seriesLabel = scopeSeriesLabel(post, data.scopeCatalog, lang);
        const rubric = scopeRubricOf(post);
        const collection = catalog.collections.find(item => item.id === scopeCollectionOf(post));
        const lead = post.articleSubtitle ? l(post.articleSubtitle).trim() : "";
        return <Fragment key={post.id}>
        <article className="air-surface cursor-pointer overflow-hidden rounded-[1.35rem] border backdrop-blur-2xl transition-colors" onClick={openCardSurface}>
          <div className="group entry-preview relative aspect-[3/2] overflow-hidden bg-gradient-to-br from-sky-900/20 to-sky-700/10 sm:aspect-[16/9] lg:aspect-[16/7]">
            {post.coverSource === "wip" ? (
              <WorkInProgress className="blob-wip--fill" />
            ) : coverMotionUrl(post) ? (
              <CoverMotion priority={index === 0} videoUrl={coverMotionUrl(post)!} posterUrl={photo && !isHeldMediaUrl(photo) ? photo : null} mediaClassName="transition-transform duration-700 group-hover:scale-105" />
            ) : photo ? (
              isHeldMediaUrl(photo) ? <WorkInProgress className="absolute inset-0" /> : <img src={displayImageUrl(photo, 1200)} alt={ui(title)} {...coverCandidates(photo, "(min-width: 1100px) 760px, (min-width: 768px) calc(100vw - 308px), 100vw")} loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
            ) : <span className="flex h-full items-center justify-center text-7xl font-light text-white/15">{ui("Scope.")}</span>}
            <Link href={`/air/${post.id}`} data-card-primary className="absolute inset-0 z-[1]" aria-label={ui(title)} />
            <div className="pointer-events-none">
              <div className="entry-cover-copy">
                <p className="text-[10px] uppercase tracking-[.2em] text-white/70">{ui(post.date)}</p>
                <h3 className="entry-title entry-title--card mt-1 line-clamp-3">{ui(title)}</h3>
                {lead ? <p className="entry-subtitle entry-subtitle--card line-clamp-2">{ui(lead)}</p> : null}
              </div>
            </div>
          </div>
          <div className="p-4 sm:p-6">
            {teaser ? <Link href={`/air/${post.id}`} className="block">
              <p className="mt-3 break-words text-sm leading-6 text-white/75">{ui(TEASER_PUBLIC_LINE)}</p>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-sky-200">{ui("Lire l’article ")}<ArrowUpRight className="h-4 w-4"/></span>
            </Link> : <PublicationCardBody section="air" post={post} html={l(post.description)} title={title} />}
          </div>
          <div className="scope-card-footer border-t border-white/15 px-5 py-4">
            <PostActions postId={post.id} title={ui(title)} visible={post.visible !== false} sharePath="/air" commentLink={`/air/${post.id}#commenter`} />
            {(rubric || seriesLabel) && <nav aria-label={lang === "fr" ? "Classement de l’article" : "Article classification"} className="scope-card-classification">
              {rubric && <Link className="scope-card-category" href={scopeViewPath({rubric})}>{copy[rubric]}</Link>}
              {collection && seriesLabel ? <Link className="scope-card-series" href={scopeViewPath({collection: collection.id})}>{seriesLabel}</Link> : seriesLabel ? <span className="scope-card-series">{seriesLabel}</span> : null}
            </nav>}
          </div>
          {editMode && <div className="flex gap-2 border-t border-white/10 px-5 py-3">
            <button className="inline-flex items-center gap-1 text-xs text-white/70" onClick={() => {
              if (post.pinned) {
                updateSocialPost(post.id, { pinned: false, pinnedAt: null });
                return;
              }
              const replaceId = choosePinToReplace(data.socialPosts ?? [], post);
              if (replaceId === null) return;
              updateSocialPost(post.id, { pinned: true, pinnedAt: new Date().toISOString() }, replaceId);
            }}><Pin className={`h-3.5 w-3.5 ${post.pinned ? "text-sky-200" : ""}`} /> {ui(post.pinned ? "Retirer l’épingle" : "Épingler")}</button>
            <button className="inline-flex items-center gap-1 text-xs text-white/70" onClick={()=>setEditing(post)}><Pencil className="h-3.5 w-3.5"/>{ui(" Modifier")}</button>
            <button className="inline-flex items-center gap-1 text-xs text-red-300" onClick={()=>{if(window.confirm("Supprimer cet article AIR ?"))removeSocialPost(post.id)}}><Trash2 className="h-3.5 w-3.5"/>{ui(" Supprimer")}</button>
          </div>}
        </article>
        {!editMode && index < visiblePosts.length - 1 && (index === 1 || (index > 1 && (index - 1) % 5 === 0)) && <UniversesWidget current="air" />}
        {!editMode && visiblePosts.length === 2 && index === 0 && <UniversesWidget current="air" />}
        </Fragment>;
      })}
    {feed.size < visiblePosts.length && <div ref={feed.end} className="relative !mt-0">
        <noscript>{visiblePosts.slice(feed.size).map(post =>
          <Link key={post.id} href={`/air/${post.id}`} className="block">{l(post.title)}</Link>
        )}</noscript>
      </div>}
          </div> : <div className="air-surface rounded-2xl border p-10 text-center backdrop-blur-xl">
      <p className="text-[10px] uppercase tracking-[.2em] text-white/50">{ui(activeTag ? "Sélection" : "À suivre")}</p>
      <h3 className="mt-3 text-xl text-white">{view && posts.length===0 ? copy.empty : ui(activeTag || independentOnly ? "Aucun article dans cette sélection." : "Les premiers articles prennent forme.")}</h3>
      {!view && !activeTag ? <p className="mt-3 text-sm text-white/70">{ui("Ici paraîtront mes décryptages, expériences et observations.")}</p> : null}
    </div>}
    <Dialog open={createOpen || !!editing} onOpenChange={v=>{if(!v){setCreateOpen(false);setEditing(null)}}}>
      <DialogContent size="form" className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{ui(editing?"Modifier un article AIR":"Nouvel article AIR")}</DialogTitle></DialogHeader>
      <SocialPostForm key={editing?.id ?? "new-air"} universe="air" initial={editing ?? undefined} defaultScope={defaultScope}
        onSubmit={publish} onCancel={()=>{setCreateOpen(false);setEditing(null)}} submitLabel={editing?"Enregistrer":"Publier"} />
      </DialogContent>
    </Dialog>
    {stream.enabled && <div ref={stream.end} aria-hidden="true" className="h-0" />}
    </section>
    <AirTagTicker
      tags={tags}
      activeTag={activeTag}
      onClear={() => setActiveTag(null)}
      onToggle={(tag) => setActiveTag((current) => current?.toLocaleLowerCase("fr") === tag.toLocaleLowerCase("fr") ? null : tag)}
    />
  </div></PublicationPaths.Provider>;
}
