import "server-only";
import type { SocialPost } from "@/lib/types";
import { concealHiddenPost } from "@/lib/post-publication";
import { editorialService } from "./adapter";
import { editorialBase, EditorialError, requireScope, type Principal } from "./config";
import { pathOf, stableJson, statusOf, versionOf } from "./model";
import { parseDocument } from "htmlparser2";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { lookupEnglish, readEnglishMemory } from "@/lib/server/english-data";
import { englishPortfolio } from "@/lib/editions/content";
import { checkRenderedArticle } from "./render-check";

export async function probeHostedMedia(url: string) {
  const accept = { Accept: "image/avif,image/webp,image/*,*/*" };
  for (const method of ["HEAD", "GET"] as const) {
    try {
      const response = await fetch(url, { method, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000), headers: method === "GET" ? { ...accept, Range: "bytes=0-0" } : accept });
      await response.body?.cancel().catch(() => undefined);
      if (response.ok || response.status === 206) return { accessible: true, status: response.status };
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const next = response.headers.get("location");
        if (!next || new URL(next, url).origin !== new URL(url).origin) return { accessible: false, status: response.status };
        const followed = await fetch(new URL(next, url), { method: "GET", cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000), headers: { ...accept, Range: "bytes=0-0" } });
        await followed.body?.cancel().catch(() => undefined);
        return { accessible: followed.ok || followed.status === 206, status: followed.status };
      }
    } catch { if (method === "GET") return { accessible: false, status: 0 }; }
  }
  return { accessible: false, status: 0 };
}
export async function verifyPublication(principal:Principal,args:{id:string;expectedVersion:string}){
  requireScope(principal,"editorial:read");
  const stored=await editorialService.current();
  const post=stored.value.data.socialPosts.find((p)=>p.id===args.id);
  if(!post)throw new EditorialError("not_found","Publication introuvable.",404);
  const storageVerified=versionOf(post)===args.expectedVersion;
  const base=editorialBase();
  const fetchOptions={cache:"no-store" as const,redirect:"error" as const,signal:AbortSignal.timeout(8000)};
  // Only our fixed site origin is fetched; article content can never choose a URL.
  let publicVerified=false,pageVerified=false;
  const renderedLocales:Array<{locale:"fr"|"en";url:string;checks?:ReturnType<typeof checkRenderedArticle>;verified:boolean}> = [];
  const englishMemory=await readEnglishMemory().catch(()=>({}));
  const englishData=englishPortfolio(stored.value.data,source=>lookupEnglish(source,englishMemory));
  try{
    const response=await fetch(`${base}/api/portfolio?editorial_verify=${Date.now()}`,fetchOptions);
    if(response.ok){
      const result=await response.json() as {data?:{socialPosts?:SocialPost[]}};
      const publicPosts=result.data?.socialPosts;
      if(Array.isArray(publicPosts)){
        const matches=publicPosts.filter((p)=>p.id===args.id);
        publicVerified=post.visible===false?matches.length===0:matches.length===1 && stableJson(matches[0])===stableJson(concealHiddenPost(post));
      }
    }
    const locales=["fr","en"] as const;
    for(const locale of locales){
      const localizedPost=(locale==="fr"?stored.value.data:englishData).socialPosts.find(item=>item.id===post.id);
      const route=`${locale==="fr"?"/fr":""}${pathOf(post)}`;
      const page=await fetch(`${base}${route}?editorial_verify=${Date.now()}`,fetchOptions);
      const html=await page.text();
      type Node={type:string;name?:string;attribs?:Record<string,string>;children?:Node[]};
      const versions:string[]=[];
      const walk=(node:Node)=>{if(node.name==="meta"&&node.attribs?.name==="pr-editorial-version")versions.push(node.attribs.content??"");node.children?.forEach(walk);};
      walk(parseDocument(html) as unknown as Node);
      const rendered=localizedPost?concealHiddenPost({...localizedPost,category:coercePostCategory(localizedPost)}):null;
      const checks=rendered&&page.ok?checkRenderedArticle(html,rendered,locale):undefined;
      const verified=post.visible===false
        ? (page.status===404||page.ok&&versions.length===0)
        : page.ok&&versions.length===1&&Boolean(rendered&&versions[0]===versionOf(rendered))&&Boolean(checks?.verified);
      renderedLocales.push({locale,url:`${base}${route}`,...(checks?{checks}:{}),verified});
    }
    pageVerified=post.visible===false?renderedLocales.every(item=>item.verified):renderedLocales.length===2&&renderedLocales.every(item=>item.verified);
  }catch{/* Report pending/failed verification without reverting concurrent edits. */}
  const mediaOrigin=process.env.R2_PUBLIC_URL?new URL(process.env.R2_PUBLIC_URL).origin:null;
  const urls=[post.bookCoverUrl,post.coverVideoUrl,post.bookPdfUrl,post.fileUrl,post.featuredEmbed?.url,...(post.inlineMedia??[]).flatMap((m)=>m.type==="text"?[]:m.type==="carousel"?m.items.map((i)=>i.url):[m.url])].filter((u):u is string=>Boolean(u));
  const hosted=[...new Set(urls)].filter((u)=>{try{const parsed=new URL(u);return parsed.origin===mediaOrigin||(parsed.origin===base&&parsed.pathname.startsWith("/api/editorial/assets/"));}catch{return false;}});
  const publicPostJson=post.visible===false?"":JSON.stringify(concealHiddenPost(post));
  const media:{url:string;accessible:boolean;expectedPublic:boolean;verified:boolean}[]=[];
  for(let i=0;i<hosted.length;i+=8)media.push(...await Promise.all(hosted.slice(i,i+8).map(async(url)=>{const internal=new URL(url).origin===base,expectedPublic=!internal||publicPostJson.includes(url);const probe=await probeHostedMedia(url);return {url,accessible:probe.accessible,status:probe.status,expectedPublic,verified:expectedPublic?probe.accessible:probe.status===404||probe.status===405};})));
  const verified=storageVerified&&publicVerified&&pageVerified&&media.every((m)=>m.verified);
  return {id:post.id,url:`${base}${pathOf(post)}`,status:statusOf(post),storageVerified,publicVerified,pageVerified,renderedLocales,media,externalEmbeds:"Les références externes sont conservées ; la lecture vidéo externe ne peut pas être garantie par un test HTTP.",verified,result:verified?"verified":"verification_pending_or_failed",instruction:verified?"Résultat vérifié.":"Ne pas annoncer une publication vérifiée. Relancer editorial_verify ; ne pas recréer le contenu."};
}
