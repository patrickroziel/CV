import { SITE_ORIGIN, languageUrl } from "@/lib/editions/urls";
import { polishInternalId, articleRoutes, polishArticlePath } from "@/lib/seo-article-routes";
import { notFound, permanentRedirect } from "next/navigation";
import { editionData } from "@/lib/server/english-data";
import { approvedPolish } from "@/lib/server/memoir-pl";
import { BookReader } from "@/components/notes/BookReader";

type Props = {searchParams:Promise<Record<string,string|string[]|undefined>>;params:Promise<{id:string}>};
async function chapter({params}:Props) {
  const {id:key} = await params;
  const id=polishInternalId(key,articleRoutes((await editionData("fr")).socialPosts));
  return (await approvedPolish((await editionData("fr")).socialPosts.find(p=>p.id===id))) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const {title:label,post} = await chapter(props);
  const {id}=post;
  const routes=articleRoutes([post]);
  const path = "/notes/"+id;
  const subtitle=typeof post.subtitle==="object"?post.subtitle?.pl:"";
  const title=post.seo?.titlePl||[label,subtitle].filter(Boolean).join(" — ");
  const description=post.seo?.descriptionPl||subtitle;
  const images=post.bookCoverUrl?[{url:post.bookCoverUrl,alt:title}]:[];
  const url=SITE_ORIGIN+polishArticlePath(id,routes);
  const english=(await editionData("en")).socialPosts.find(p=>p.id===id);
  const includeEn=english && (!("editionState" in english)||english.editionState!=="pending"||("nativeEnglish" in english&&english.nativeEnglish));
  const fr=languageUrl(path,"fr",routes), en=languageUrl(path,"en",routes);
  return {title,description,openGraph:{images,siteName:"Patrick Roziel",title,description,url,locale:"pl_PL",type:"article"},twitter:{images,title,description,card:"summary_large_image"}, alternates:{canonical:polishArticlePath(id,routes),languages:{pl:polishArticlePath(id,routes),fr,...(includeEn?{en}:{}),"x-default":includeEn?en:fr}}};
}
export default async function PolishBook(props:Props) {
  const {post} = await chapter(props);
  const canonical=polishArticlePath(post.id,articleRoutes([post]));
  if("/pl/notes/"+(await props.params).id!==canonical){
    const query=new URLSearchParams();
    for(const [key,value] of Object.entries(await props.searchParams??{}))if(value!==undefined)
      for(const item of [value].flat())query.append(key,item);
    permanentRedirect(canonical+(query.size?"?"+query:""));
  }
  return <main lang="pl" className="article-reader-page no-print relative z-10 min-h-screen pt-24 sm:pt-28">
    <BookReader polish id={post.id} initialPost={post}/>
  </main>;
}
