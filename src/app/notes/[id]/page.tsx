import { resolveArticleRequest, type ArticlePageProps } from "@/lib/server/article-route-request";
import { isBackofficeAdmin } from "@/lib/server/backoffice-auth";
import { approvedPolish } from "@/lib/server/memoir-pl";
import { notFound } from "next/navigation";
import { editionData } from "@/lib/server/english-data";
import { ArticleJsonLd } from "@/components/seo/JsonLd";
import { EntryReader } from "@/components/notes/EntryReader";
import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
export default async function ArticlePage(props:ArticlePageProps){
  const {locale,id,post}=await resolveArticleRequest("notes",props);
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
