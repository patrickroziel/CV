"use client";

import Link from "@/components/i18n/EditionLink";
import { usePublicPathname } from "@/components/i18n/EditionLink";
import { Compass, Film, Music2, Network, Tv } from "lucide-react";
import { getL } from "@/lib/i18n-content";
import { scopeCopy, scopeRubrics, scopeViewPath, type ScopeCatalog, type ScopeView } from "@/lib/scope";

const rubricIcons = {experiences:Compass,"power-influence":Network,films:Film,series:Tv,"music-videos":Music2};

export function ScopeNavigation({locale}:{catalog:ScopeCatalog;locale:"en"|"fr"}) {
  const path=usePublicPathname();
  const copy=scopeCopy[locale];
  return <nav aria-label={locale==="fr"?"Rubriques de Scope":"Scope sections"} className="section-menu-bar scope-menu md:flex-col md:items-stretch md:justify-start md:rounded-[1.25rem] md:p-3">
    {scopeRubrics.map(rubric=>{
      const href=scopeViewPath({rubric});
      const active=path===href;
      const Icon=rubricIcons[rubric];
      return <Link key={rubric} href={active?"/air":href} aria-current={active?"page":undefined}
        className={`inline-flex min-h-10 shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] transition-colors md:w-full md:rounded-xl md:px-2.5 md:py-2 md:text-left md:text-sm ${active?"bg-white/15 text-white":"text-white/75 hover:bg-white/10 hover:text-white"}`}>
        <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-sky-200/85"/>
        <span>{copy[rubric]}</span>
      </Link>;
    })}
  </nav>;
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
