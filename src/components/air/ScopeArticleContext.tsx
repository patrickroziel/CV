"use client";

import Link from "@/components/i18n/EditionLink";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { getL } from "@/lib/i18n-content";
import { getScopeCatalog, scopeCollectionOf, scopeCopy, scopeRubricOf, scopeSeriesLabel, scopeViewPath } from "@/lib/scope";
import type { SocialPost } from "@/lib/types";

export function ScopeArticleContext({post}:{post:SocialPost}) {
  const {data,locale}=usePortfolio();
  const lang=locale==="en"?"en":"fr";
  const copy=scopeCopy[lang];
  const rubric=scopeRubricOf(post);
  const catalog=getScopeCatalog(data.scopeCatalog);
  const collection=catalog.collections.find(item=>item.id===scopeCollectionOf(post));
  const work=catalog.works.find(item=>item.id===(post.workId??collection?.workId));
  const references=post.audiovisualReferences??[];
  const warning=getL(post.spoilerWarning,lang).trim();
  const seriesLabel=scopeSeriesLabel(post,data.scopeCatalog,lang);
  if(!rubric && !collection && !seriesLabel && !work)return null;
  return <div className="mb-4 grid gap-2 text-sm text-sky-100/90">
    <nav aria-label="Scope" className="flex flex-wrap gap-2">
      {rubric&&<Link className="rounded-full bg-sky-300/10 px-2.5 py-1 hover:bg-white/15" href={scopeViewPath({rubric})}>{copy[rubric]}</Link>}
      {collection&&<Link className="rounded-full bg-sky-300/10 px-2.5 py-1 hover:bg-white/15" href={scopeViewPath({collection:collection.id})}>{seriesLabel}</Link>}
      {!collection&&seriesLabel&&<span className="rounded-full bg-sky-300/10 px-2.5 py-1">{seriesLabel}</span>}
      {work&&<Link className="rounded-full bg-sky-300/10 px-2.5 py-1 hover:bg-white/15" href={scopeViewPath({work:work.id})}>{getL(work.title,lang)}</Link>}
    </nav>
    {rubric && !post.contentHidden && (warning || references.length>0)&&<details className="rounded-xl border border-sky-200/20 bg-slate-900/40 px-3 py-2">
      <summary className="cursor-pointer font-semibold">{warning?copy.spoilers:copy.references}</summary>
      {warning&&<p className="mt-2 whitespace-pre-line">{warning}</p>}
      {references.length>0&&<p className="mt-2">{references.map(ref=>[ref.season?copy.season+" "+ref.season:"",ref.episode?copy.episode+" "+ref.episode:""].filter(Boolean).join(" · ")).join(" / ")}</p>}
    </details>}
  </div>;
}
