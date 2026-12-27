import { SITE_ORIGIN, languageUrl } from "@/lib/editions/urls";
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
  const description = typeof post.subtitle === "object" ? post.subtitle?.pl : undefined;
  const images = post.bookCoverUrl ? [{url:post.bookCoverUrl,alt:[title,description].join(" — ")}] : [];
  const social = id === "e26e805d-ff72-4f82-a684-43da8a7f6df7" ? {
    description,
    openGraph:{type:"article" as const, locale:"pl_PL", siteName:"Patrick Roziel",
      url:SITE_ORIGIN+polishArticlePath(id,routes), title, description, images},
    twitter:{card:"summary_large_image" as const,title,description,images}
  } : {};
  return {title, ...social, alternates:{canonical:polishArticlePath(id,routes),languages:{pl:polishArticlePath(id,routes),fr:languageUrl(path,"fr",routes),en:languageUrl(path,"en",routes),"x-default":languageUrl(path,"en",routes)}}};
}
export default async function PolishBook(props:Props) {
  const {post} = await chapter(props);
  return <main lang="pl" className="article-reader-page no-print relative z-10 min-h-screen pt-24 sm:pt-28">
    <BookReader polish id={post.id} initialPost={post}/>
  </main>;
}
