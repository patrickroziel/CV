import { languageUrl } from "@/lib/editions/urls";
import { articleRoutes, polishArticlePath } from "@/lib/seo-article-routes";
import { notFound } from "next/navigation";
import { editionData } from "@/lib/server/english-data";
import { approvedPolish } from "@/lib/server/memoir-pl";
import { BookReader } from "@/components/notes/BookReader";

type Props = {params:Promise<{id:string}>};
async function chapter({params}:Props) {
  const {id} = await params;
  return (await approvedPolish((await editionData("fr")).socialPosts.find(p=>p.id===id))) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const {title,post} = await chapter(props);
  const {id}=post;
  const routes=articleRoutes([post]);
  const path = "/notes/"+id;
  return {title, alternates:{canonical:polishArticlePath(id,routes),languages:{pl:polishArticlePath(id,routes),fr:languageUrl(path,"fr",routes),en:languageUrl(path,"en",routes),"x-default":languageUrl(path,"en",routes)}}};
}
export default async function PolishBook(props:Props) {
  const {post} = await chapter(props);
  return <main lang="pl" className="article-reader-page no-print relative z-10 min-h-screen pt-24 sm:pt-28">
    <BookReader polish id={post.id} initialPost={post}/>
  </main>;
}
