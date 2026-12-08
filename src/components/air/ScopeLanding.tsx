import { notFound } from "next/navigation";
import { AirFeed } from "@/components/air/AirFeed";
import { editionRequest } from "@/lib/server/edition-request";
import { editionData } from "@/lib/server/english-data";
import { getScopeCatalog, inScopeView, scopeViewEntry, scopeViewPath, type ScopeView } from "@/lib/scope";

export async function ScopeLanding({view}:{view?:ScopeView}) {
  const {locale}=await editionRequest();
  const data=await editionData(locale);
  const catalog=getScopeCatalog(data.scopeCatalog);
  if(view && !scopeViewEntry(view,catalog))notFound();
  const posts=data.socialPosts.filter(p=>p.universe==="air" && inScopeView(p,view,catalog));
  return <main className="no-print relative z-10 min-h-screen pb-20 pt-24 sm:pt-28">
    {locale==="en" && posts.length>0 && <p className="mx-auto mb-4 max-w-[1180px] px-4 text-xs text-zinc-300">English translations are awaiting editorial review. <a className="underline" href={view?"/fr"+scopeViewPath(view):"/fr/air"} hrefLang="fr">Read the French originals</a></p>}
    <AirFeed seedPosts={posts} view={view}/>
  </main>;
}
