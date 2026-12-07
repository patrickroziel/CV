import { notFound } from "next/navigation";
import { editionRequest } from "@/lib/server/edition-request";
import { cardFor, pageMetadata } from "@/lib/server/share-edition";
import LightsPage from "../page";
export const generateMetadata = () => pageMetadata();
export default async function Light({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!await cardFor("/lights/"+id,(await editionRequest()).locale))notFound();
  return <LightsPage/>;
}
