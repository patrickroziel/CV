import { getScopeCatalog, scopeRubrics, scopeViewPath } from "@/lib/scope";
import type { MetadataRoute } from "next";
import { editionData } from "@/lib/server/english-data";
import { languageUrl, SITE_ORIGIN } from "@/lib/editions/urls";
export const dynamic = "force-dynamic";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const data=await editionData("fr");
  const catalog=getScopeCatalog(data.scopeCatalog);
  const paths=["/","/notes","/air","/work","/lights","/projets","/plan-du-site",
    ...scopeRubrics.map(rubric=>scopeViewPath({rubric})),...catalog.collections.map(c=>scopeViewPath({collection:c.id})),...catalog.works.map(w=>scopeViewPath({work:w.id})),
    ...data.socialPosts.map(p=>`/${p.universe==="air"?"air":"notes"}/${p.id}`),
    ...(data.ghostPages||[]).map(p=>"/g/"+p.slug),...data.projects.map(p=>"/projets/"+p.id),
    ...(data.lightNotes||[]).filter(n=>n.visible).map(n=>"/lights/"+n.id),
    ...(data.quotes?.services||[]).filter(s=>s.show).map(s=>"/devis/"+s.id)];
  return paths.flatMap(path=>{
    const languages={en:SITE_ORIGIN+languageUrl(path,"en"),fr:SITE_ORIGIN+languageUrl(path,"fr"),"x-default":SITE_ORIGIN+languageUrl(path,"en")};
    return [languages.en,languages.fr].map(url=>({url,alternates:{languages}}));
  });
}
