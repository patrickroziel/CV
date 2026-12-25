import { isBackofficeAdmin } from "@/lib/server/backoffice-auth";
import { approvedPolish } from "@/lib/server/memoir-pl";
import { notFound } from "next/navigation";
import { editionRequest } from "@/lib/server/edition-request";
import { editionData } from "@/lib/server/english-data";
import { ArticleJsonLd } from "@/components/seo/JsonLd";
import { EntryReader } from "@/components/notes/EntryReader";
import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
export default async function ArticlePage({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  const {locale}=await editionRequest();
  const data=await editionData(locale);
  const post=data.socialPosts.find(p=>p.id===id && (p.universe==="air")===false);
  if (!post) {
    if (!(await isBackofficeAdmin())) notFound();
    return <main className="article-reader-page no-print relative z-10 min-h-screen pt-24 sm:pt-28"><EntryReader id={id} /></main>;
  }
  const path=`/notes/${id}`;
  return <main className="article-reader-page no-print relative z-10 min-h-screen pt-24 sm:pt-28">
    <ArticleJsonLd post={post} path={path} section="Notes" locale={locale}/>
    <EntryReader id={id} initialPost={post} polishAvailable={post.category==="Livre" && !!(await approvedPolish((await editionData("fr")).socialPosts.find(x=>x.id===id)))}/>
  </main>;
}
