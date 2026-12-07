import {cardFor,cardHref} from "@/lib/server/share-edition";
export async function GET(request:Request){
  const locale=new URL(request.url).searchParams.get("lang")==="fr"?"fr":"en";
  const card=await cardFor("/lights",locale);
  return card?Response.redirect(cardHref(card,locale),307):new Response(null,{status:404});
}
