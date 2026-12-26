"use client";

import Link from "@/components/i18n/EditionLink";
import { usePublicPathname } from "@/components/i18n/EditionLink";
import { useState, useLayoutEffect, useRef } from "react";
import { Compass, Film, Music2, Network, Tv } from "lucide-react";
import { getL } from "@/lib/i18n-content";
import { scopeCopy, scopeRubrics, scopeViewPath, type ScopeCatalog, type ScopeView, type ScopeRubric } from "@/lib/scope";

const rubricIcons = {experiences:Compass,"power-influence":Network,films:Film,series:Tv,"music-videos":Music2};

export type ScopeNavEntry = { id:string; title:string; rubric:ScopeRubric|null };

export function ScopeNavigation({locale,catalog,view,entries=[]}:{catalog:ScopeCatalog;locale:"en"|"fr";view?:ScopeView;entries?:ScopeNavEntry[]}) {
  const path=usePublicPathname();
  const copy=scopeCopy[locale];
  const [hovered,setHovered]=useState<ScopeRubric|null>(null);
  const mobileRef=useRef<HTMLElement>(null);
  const activeRubric=view ? ("rubric" in view ? view.rubric : "work" in view ? catalog.works.find(w=>w.id===view.work)?.rubricId : catalog.collections.find(c=>c.id===view.collection)?.rubricId ?? catalog.works.find(w=>w.id===catalog.collections.find(c=>c.id===view.collection)?.workId)?.rubricId) : undefined;
  useLayoutEffect(()=>{
    const bar=mobileRef.current;
    const active=bar?.querySelector<HTMLElement>('[aria-current="true"]');
    if(!bar||!active||!bar.clientWidth)return;
    const offset=active.getBoundingClientRect().left-bar.getBoundingClientRect().left;
    if(offset<0||offset+active.offsetWidth>bar.clientWidth)bar.scrollLeft+=offset-(bar.clientWidth-active.offsetWidth)/2;
  },[activeRubric,path]);
  const label=locale==="fr"?"Rubriques de Scope":"Scope sections";
  const articleLabel=locale==="fr"?"Articles":"Articles";
  const grouped=scopeRubrics.map(id=>({id,items:entries.filter(p=>p.rubric===id).sort((a,b)=>a.title.localeCompare(b.title,locale,{numeric:true,sensitivity:"base"}))}));
  const subClass="block rounded-lg px-2 py-1.5 text-xs leading-snug text-white/65 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-sky-200";
  return <>
    <aside className="scope-desktop-rail min-w-0">
      <nav className="universe-rail space-y-0.5" aria-label={label}>
        {grouped.map(({id,items})=>{
          const href=scopeViewPath({rubric:id}),active=activeRubric===id,Icon=rubricIcons[id];
          const collections=catalog.collections.filter(c=>c.rubricId===id || (!c.rubricId && catalog.works.some(w=>w.id===c.workId && w.rubricId===id)));
          const works=catalog.works.filter(w=>w.rubricId===id);
          const expanded=hovered===id;
          return <div key={id} onMouseEnter={()=>setHovered(id)} onMouseLeave={()=>setHovered(current=>current===id?null:current)}
            onFocus={()=>setHovered(id)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setHovered(current=>current===id?null:current);}}>
            <Link href={path===href?"/air":href} aria-current={active?"true":undefined} className={`flex w-full min-h-10 items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors ${active?"bg-white/15 text-white":"text-white/75 hover:bg-white/10 hover:text-white"}`}>
              <span className="inline-flex min-w-0 items-center gap-2"><Icon className="h-3.5 w-3.5 shrink-0 text-sky-200/85" aria-hidden/><span>{copy[id]}</span></span>
              <span className="text-[11px] tabular-nums text-white/40">{items.length}</span>
            </Link>
            {expanded && (items.length>0||collections.length>0||works.length>0) && <div className="ml-3 max-h-[45vh] overflow-y-auto overscroll-contain border-l border-sky-100/15 py-1 pl-2">
              {collections.length>0&&<><p className="px-2 pt-1 text-[10px] text-sky-100/50">{copy.collections}</p>{collections.map(c=><Link key={c.id} href={scopeViewPath({collection:c.id})} prefetch={false} className={subClass}>{getL(c.title,locale)}</Link>)}</>}
              {works.length>0&&<><p className="px-2 pt-1 text-[10px] text-sky-100/50">{copy.works}</p>{works.map(w=><Link key={w.id} href={scopeViewPath({work:w.id})} prefetch={false} className={subClass}>{getL(w.title,locale)}</Link>)}</>}
              {items.length>0&&<><p className="px-2 pt-1 text-[10px] text-sky-100/50">{articleLabel}</p>{items.map(p=><Link key={p.id} href={`/air/${p.id}`} prefetch={false} className={subClass}>{p.title}</Link>)}</>}
            </div>}
          </div>;
        })}
      </nav>
    </aside>
    <nav ref={mobileRef} aria-label={label} className="scope-mobile-categories section-menu-bar mt-3 min-w-0">
      {grouped.map(({id,items})=>{
        const href=scopeViewPath({rubric:id}),active=activeRubric===id,Icon=rubricIcons[id];
        return <Link key={id} href={path===href?"/air":href} aria-current={active?"true":undefined}
          className={`inline-flex min-h-10 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] transition-colors ${active?"bg-white/15 text-white":"text-white/75 hover:bg-white/10 hover:text-white"}`}>
          <Icon aria-hidden className="h-3.5 w-3.5 shrink-0 text-sky-200/85"/><span>{copy[id]}</span>
          <span className="text-[11px] tabular-nums text-white/40">{items.length}</span>
        </Link>;
      })}
    </nav>
  </>;
}

export function ScopeHeader({catalog,locale,view}:{catalog:ScopeCatalog;locale:"en"|"fr";view:ScopeView}) {
  const copy=scopeCopy[locale];
  const collection="collection" in view?catalog.collections.find(c=>c.id===view.collection):undefined;
  const work="work" in view?catalog.works.find(w=>w.id===view.work):catalog.works.find(w=>w.id===collection?.workId);
  const rubric="rubric" in view?view.rubric:collection?.rubricId??work?.rubricId;
  const title=collection?getL(collection.title,locale):work?getL(work.title,locale):rubric?copy[rubric]:"Scope";
  const subtitle=getL(collection?.subtitle??work?.subtitle,locale);
  const description=getL(collection?.description??work?.description,locale);
  const cover=(collection??work)?.coverUrl;
  const linkedCollections=catalog.collections.filter(c=>("rubric" in view && c.rubricId===view.rubric)||("work" in view && c.workId===view.work));
  const linkedWorks="rubric" in view?catalog.works.filter(w=>w.rubricId===view.rubric):[];
  if("rubric" in view) return <header className="mb-3">
    <h1 className="sr-only">{title}</h1>
    {linkedCollections.length>0&&<div className="flex flex-wrap items-center gap-2 text-xs text-sky-100">
      <span>{copy.collections}</span>
      {linkedCollections.map(item=><Link key={item.id} href={scopeViewPath({collection:item.id})} className="rounded-full border border-sky-200/20 bg-white/[0.06] px-3 py-1.5 hover:bg-white/10">{getL(item.title,locale)}</Link>)}
    </div>}
    {linkedWorks.length>0&&<div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-sky-100">
      <span>{copy.works}</span>
      {linkedWorks.map(item=><Link key={item.id} href={scopeViewPath({work:item.id})} className="rounded-full border border-sky-200/20 px-3 py-1.5 hover:bg-white/10">{getL(item.title,locale)}</Link>)}
    </div>}
  </header>;
  return <header className="mb-4 overflow-hidden rounded-[1.35rem] border border-sky-200/20 bg-[linear-gradient(145deg,rgba(33,69,100,.72),rgba(8,21,39,.79)_72%)] shadow-xl backdrop-blur-xl md:mb-6">
    {cover&&<img src={cover} alt="" className="aspect-[1200/480] w-full object-cover" decoding="async"/>}
    <div className="grid gap-2 p-4 sm:gap-4 sm:p-7">
      <p className="text-xs font-medium uppercase tracking-[.2em] text-sky-200">{rubric?copy[rubric]:"Scope"}</p>
      <h1 className="text-2xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">{title}</h1>
      {subtitle&&<p className="text-base text-sky-100">{subtitle}</p>}
      {description&&<p className="whitespace-pre-line text-sm leading-7 text-slate-200">{description}</p>}
      {collection && work && <Link className="w-fit rounded-xl border border-sky-200/25 px-3 py-2 text-sm text-white hover:bg-white/10" href={scopeViewPath({work:work.id})}>{getL(work.title,locale)}</Link>}
      {linkedCollections.length>0&&<div className="flex flex-wrap gap-2">
        {linkedCollections.map(item=><Link key={item.id} href={scopeViewPath({collection:item.id})} className="rounded-full border border-sky-200/20 px-3 py-1 text-sm text-sky-100 hover:bg-white/10">{getL(item.title,locale)}</Link>)}
      </div>}
    </div>
  </header>;
}
