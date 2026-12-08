import { cardFor, cardHref } from "@/lib/server/share-edition";
import { cardResponse } from "@/lib/og/edition-card";
export const runtime = "nodejs";
export async function GET(_request:Request,{params}:{params:Promise<{locale:string;asset:string[]}>}){
  const {locale,asset}=await params;
  if((locale!=="en"&&locale!=="fr")||asset.length<2||asset.length>4)return new Response(null,{status:404});
  const filename=asset.at(-1);
  if(!filename || !/^[a-f0-9]{16}\.jpg$/.test(filename))return new Response(null,{status:404});
  const route=asset.slice(0,-1).join("/");
  const card=await cardFor(route==="home"?"/":"/"+route,locale);
  if(!card)return new Response(null,{status:404});
  if(!cardHref(card,locale).endsWith("/"+filename))return new Response(null,{status:307,headers:{Location:cardHref(card,locale),"Cache-Control":"no-store"}});
  return cardResponse(card,locale,false,true);
}
