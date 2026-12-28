import { articleRoutes, polishArticlePath } from "@/lib/seo-article-routes";
import { approvedPolish } from "@/lib/server/memoir-pl";
import { polishMemoirIds } from "@/lib/notes-label";
import { getScopeCatalog, scopeRubrics, scopeViewPath } from "@/lib/scope";
import type { MetadataRoute } from "next";
import { editionData } from "@/lib/server/english-data";
import { languageUrl, SITE_ORIGIN } from "@/lib/editions/urls";
export const dynamic = "force-dynamic";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const data=await editionData("fr");
  const catalog=getScopeCatalog(data.scopeCatalog);
  const routes=articleRoutes(data.socialPosts);
  const polish=new Set((await Promise.all(data.socialPosts.filter(p=>polishMemoirIds.includes(p.id)).map(async p=>await approvedPolish(p)?p.id:null))).filter((id):id is string=>!!id));
  const pending=new Set((await editionData("en")).socialPosts.filter(p=>("editionState" in p && p.editionState==="pending" && !("nativeEnglish" in p && p.nativeEnglish))).map(p=>p.id));
  const paths=["/","/notes","/air","/work","/lights","/projets","/plan-du-site",
    ...scopeRubrics.map(rubric=>scopeViewPath({rubric})),...catalog.collections.map(c=>scopeViewPath({collection:c.id})),...catalog.works.map(w=>scopeViewPath({work:w.id})),
    ...data.socialPosts.filter(p=>p.visible!==false&&!p.contentHidden).map(p=>`/${p.universe==="air"?"air":"notes"}/${p.id}`),
    ...(data.ghostPages||[]).map(p=>"/g/"+p.slug),...data.projects.map(p=>"/projets/"+p.id),
    ...(data.lightNotes||[]).filter(n=>n.visible).map(n=>"/lights/"+n.id),
    ...(data.quotes?.services||[]).filter(s=>s.show).map(s=>"/devis/"+s.id)];
  return paths.flatMap(path=>{
    const languages:Record<string,string>={en:SITE_ORIGIN+languageUrl(path,"en",routes),fr:SITE_ORIGIN+languageUrl(path,"fr",routes),"x-default":SITE_ORIGIN+languageUrl(path,"en",routes)};
    const urls=[languages.en,languages.fr];
    if(/^\/(notes|air)\/[^/]+$/.test(path)&&pending.has(path.split("/")[2])){
      urls.shift();delete languages.en;languages["x-default"]=languages.fr;
    }
    if(path.startsWith("/notes/")&&polish.has(path.slice(7))){languages.pl=SITE_ORIGIN+polishArticlePath(path.slice(7),routes);urls.push(languages.pl);}
    return urls.map(url=>({url,alternates:{languages}}));
  });
}
