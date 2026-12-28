import "server-only";
import { permanentRedirect } from "next/navigation";
import { editionRequest } from "./edition-request";
import { editionData } from "./english-data";
import { articleId, articleRoutes } from "@/lib/seo-article-routes";
import { languageUrl } from "@/lib/editions/urls";
export type ArticlePageProps={params:Promise<{id:string}>;searchParams?:Promise<Record<string,string|string[]|undefined>>};
export async function resolveArticleRequest(section:"notes"|"air",props:ArticlePageProps){
  const {id:key}=await props.params;
  const {locale,language,requestedPath}=await editionRequest();
  const data=await editionData(locale);
  const id=articleId(section,key,data.socialPosts);
  const post=data.socialPosts.find(p=>p.id===id&&(p.universe==="air")===(section==="air"));
  if(post){
    const routes=articleRoutes(data.socialPosts);
    const canonical=languageUrl("/"+section+"/"+id,language,routes);
    const destination=new URL(canonical,"https://patrickroziel.com");
    if(requestedPath!==destination.pathname){
      const params=await props.searchParams;
      for(const [name,value] of Object.entries(params??{})){
        if(name==="lang"&&(language==="en-US"||language==="fr"))continue;
        if(value===undefined)continue;
        destination.searchParams.delete(name);
        for(const v of Array.isArray(value)?value:[value])destination.searchParams.append(name,v);
      }
      permanentRedirect(destination.pathname+destination.search);
    }
  }
  return {locale,id,post};
}
