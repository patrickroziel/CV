import { feedPreview } from "@/lib/server/feed-preview";
import { notFound } from "next/navigation";
import { AirFeed } from "@/components/air/AirFeed";
import { editionRequest } from "@/lib/server/edition-request";
import { editionData } from "@/lib/server/english-data";
import { getScopeCatalog, inScopeView, scopeViewEntry, type ScopeView } from "@/lib/scope";

export async function ScopeLanding({view}:{view?:ScopeView}) {
  const {locale}=await editionRequest();
  const data=await editionData(locale);
  const catalog=getScopeCatalog(data.scopeCatalog);
  if(view && !scopeViewEntry(view,catalog))notFound();
  const posts=data.socialPosts.filter(p=>p.universe==="air" && inScopeView(p,view,catalog));
  return <main className="no-print relative z-10 min-h-screen pb-20 pt-24 sm:pt-28">
    <AirFeed seedPosts={posts.map(post => feedPreview(post, locale))} view={view}/>
  </main>;
}
