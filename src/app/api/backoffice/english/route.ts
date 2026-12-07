import { isBackofficeAdmin } from "@/lib/server/backoffice-auth";
import { loadPortfolio } from "@/lib/server/portfolio-db";
import { englishPost } from "@/lib/editions/content";
import { lookupEnglish,readEnglishMemory } from "@/lib/server/english-data";
import { getL } from "@/lib/i18n-content";
export async function GET(request:Request){
  const headers={"Cache-Control":"private, no-store"};
  if(!await isBackofficeAdmin())return Response.json({error:"Accès refusé."},{status:401,headers});
  const id=new URL(request.url).searchParams.get("id"),stored=await loadPortfolio();
  const post=stored.data.socialPosts.find(p=>p.id===id);
  if(!post)return Response.json({}, {status:404,headers});
  const saved=await readEnglishMemory();
  const english=englishPost(post,s=>lookupEnglish(s,saved));
  return Response.json({pending:english.editionState==="pending",fields:Object.fromEntries(
    (["title","subtitle","articleSubtitle","description"] as const).map(f=>[f,getL(english[f],"en")]))},{headers});
}
