"use client";

import { ArrowUpRight, Film, Tv, Music2 } from "lucide-react";
import Link from "@/components/i18n/EditionLink";
import { usePublicPathname } from "@/components/i18n/EditionLink";
import { getL } from "@/lib/i18n-content";
import { scopeCopy, scopeViewPath, type ScopeCatalog, type ScopeView } from "@/lib/scope";

export function ScopeNavigation({catalog, locale}:{catalog:ScopeCatalog;locale:"en"|"fr"}) {
  const path=usePublicPathname();
  const copy=scopeCopy[locale];
  const links=catalog.collections.filter(c=>!c.rubricId).map(c=>({href:scopeViewPath({collection:c.id}),name:getL(c.title,locale)}));
  const shelf=[
    {href:scopeViewPath({rubric:"films"}),name:copy.films,Icon:Film},
    {href:scopeViewPath({rubric:"series"}),name:copy.series,Icon:Tv},
    {href:scopeViewPath({rubric:"music-videos"}),name:copy["music-videos"],Icon:Music2},
  ];
  return <nav aria-label="Scope" className="air-surface grid gap-2.5 rounded-[1.35rem] border border-sky-200/20 px-4 py-3.5 backdrop-blur-xl md:px-3 md:py-4">
    <div className="grid gap-1">
      <p className="text-[10px] font-semibold uppercase tracking-[.13em] text-sky-100/85">{copy.editorialSeries}</p>
      {links.map(({href,name})=><Link className={`flex min-w-0 items-center justify-between gap-2 rounded-lg py-1 text-[13px] leading-5 text-white/90 hover:text-sky-100 ${path===href?"font-semibold text-sky-100":""}`} aria-current={path===href?"page":undefined} href={href} key={href}>
        <span className="min-w-0">{name}</span><ArrowUpRight aria-hidden className="h-3.5 w-3.5 shrink-0 text-sky-200/55"/>
      </Link>)}
    </div>
    <div className="border-t border-sky-100/20 pt-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-[.13em] text-sky-100/85">{copy.title}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 md:gap-x-2">
        {shelf.map(({href,name,Icon})=><Link className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg py-1 text-[13px] text-white/85 hover:text-sky-100 ${path===href?"font-semibold text-sky-100":""}`} aria-current={path===href?"page":undefined} href={href} key={href}>
          <Icon aria-hidden className="h-4 w-4 shrink-0 text-sky-200"/><span>{name}</span>
        </Link>)}
      </div>
    </div>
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
  return <header className="mb-4 overflow-hidden rounded-[1.35rem] border border-sky-200/20 bg-[linear-gradient(145deg,rgba(33,69,100,.72),rgba(8,21,39,.79)_72%)] shadow-xl backdrop-blur-xl md:mb-6">
    {cover&&<img src={cover} alt="" className="aspect-[1200/480] w-full object-cover" decoding="async"/>}
    <div className="grid gap-2 p-4 sm:gap-4 sm:p-7">
      <p className="text-xs font-medium uppercase tracking-[.2em] text-sky-200">{rubric?copy.title:"Scope"}</p>
      <h1 className="text-2xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">{title}</h1>
      {subtitle&&<p className="text-base text-sky-100">{subtitle}</p>}
      {description&&<p className="hidden whitespace-pre-line text-sm leading-7 text-slate-200 sm:block">{description}</p>}
      {"rubric" in view&&<div className="hidden max-w-prose gap-2 text-sm leading-7 text-slate-200 sm:grid">
        {view.rubric==="music-videos"?<p>{copy.musicDescription}</p>:copy.description.map(paragraph=><p key={paragraph}>{paragraph}</p>)}
      </div>}
      {(description||"rubric" in view)&&<details className="text-xs text-slate-200 sm:hidden"><summary className="cursor-pointer text-sky-100">{locale==="en"?"About this section":"À propos de cette rubrique"}</summary>
        <div className="mt-2 grid gap-2 leading-5">{description&&<p className="whitespace-pre-line">{description}</p>}{"rubric" in view&&(view.rubric==="music-videos"?<p>{copy.musicDescription}</p>:copy.description.map(paragraph=><p key={paragraph}>{paragraph}</p>))}</div>
      </details>}
      {collection && work && <Link className="w-fit rounded-xl border border-sky-200/25 px-3 py-2 text-sm text-white hover:bg-white/10" href={scopeViewPath({work:work.id})}>{getL(work.title,locale)}</Link>}
      {linkedCollections.length>0&&<div className="grid gap-2">
        <h2 className="text-sm font-semibold text-sky-100">{copy.collections}</h2>
        <div className="grid gap-2 sm:grid-cols-2">{linkedCollections.map(item=><Link key={item.id} href={scopeViewPath({collection:item.id})} className="grid gap-1 rounded-xl border border-sky-200/20 bg-white/[0.06] p-3 hover:bg-white/10">
          <span className="font-semibold text-white">{getL(item.title,locale)}</span>
          {getL(item.subtitle,locale)&&<span className="text-sm leading-5 text-sky-100/85">{getL(item.subtitle,locale)}</span>}
        </Link>)}</div>
      </div>}
      {linkedWorks.length>0&&<div className="flex flex-wrap items-center gap-2 text-sm text-sky-100">
        <span className="font-semibold">{copy.works}</span>
        {linkedWorks.map(item=><Link key={item.id} href={scopeViewPath({work:item.id})} className="rounded-full border border-sky-200/20 px-3 py-1 hover:bg-white/10">{getL(item.title,locale)}</Link>)}
      </div>}
    </div>
  </header>;
}
