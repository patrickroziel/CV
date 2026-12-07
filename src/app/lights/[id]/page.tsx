import { notFound } from "next/navigation";
import { editionRequest } from "@/lib/server/edition-request";
import { cardFor, pageMetadata } from "@/lib/server/share-edition";
import {LightsFeed} from "@/components/lights/LightsFeed";
export const generateMetadata = () => pageMetadata();
export default async function Light({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!await cardFor("/lights/"+id,(await editionRequest()).locale))notFound();
  return <main className="no-print relative z-10 min-h-screen pb-24 pt-24 sm:pt-28"><LightsFeed focusId={id}/></main>;
}
