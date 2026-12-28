import {spanishPreview} from "@/lib/stored-spanish";
import { feedPreview } from "@/lib/server/feed-preview";
import { getL } from "@/lib/i18n-content";
import { notFound } from "next/navigation";
import { AirFeed } from "@/components/air/AirFeed";
import { editionRequest } from "@/lib/server/edition-request";
import { editionData } from "@/lib/server/english-data";
import { getScopeCatalog, inScopeView, scopeViewEntry, scopeRubricOf, type ScopeView } from "@/lib/scope";

export async function ScopeLanding({view}:{view?:ScopeView}) {
  const {locale,language}=await editionRequest();
  const data=await editionData(locale);
  const catalog=getScopeCatalog(data.scopeCatalog);
  if(view && !scopeViewEntry(view,catalog))notFound();
  const posts=data.socialPosts.filter(p=>p.universe==="air" && inScopeView(p,view,catalog));
  const navigationEntries=data.socialPosts.filter(p=>p.universe==="air" && p.visible!==false).map(p=>({id:p.id,title:getL(p.title,locale).trim()||(locale==="fr"?"Sans titre":"Untitled"),rubric:scopeRubricOf(p)}));
  return <main className="no-print relative z-10 min-h-screen pb-20 pt-24 sm:pt-28">
    <AirFeed seedPosts={posts.map(post => feedPreview(language==="es"?spanishPreview(post):post, locale))} navigationEntries={navigationEntries} view={view}/>
  </main>;
}
