import {originalPaths} from "./source-paths.mjs";
import {chapterId,chapterPaths,pinned} from "./chapter-two.mjs";
import continuity from "./navigation-release.mjs";
import {searchModule} from "./v2-search.mjs";
import {reader} from "./publication-reader.mjs";
import {reserved,safe,batch,searchIndex,extendSitemap} from "./publication-catalog.mjs";
// Exact revisions by default. Following future owner-approved revisions is an
// independent, explicit opt-in for each UUID, never a global wildcard.
function approvedRows(env,rows){
 const allowed=new Set((env.PUBLICATION_HTML_READY||"").split(","));
 const follow=new Set((env.PUBLICATION_FOLLOW_IDS||"").split(","));
 for(const row of rows)if(((row.id!==chapterId&&follow.has(row.id))||(env.OWNER_RELEASES==="yes"&&row.ownerReleased===true))&&row.publishedAt&&safe(row,row.lang))allowed.add(row.id+"@"+row.revision);
 return allowed;
}
const stop=status=>new Response(null,{status,headers:{"cache-control":"private, no-store","x-robots-tag":"noindex"}});
export default {async fetch(req,env){
 const u=new URL(req.url);
 const configured=env.OWNER_RELEASES==="yes"||env.PUBLICATION_HTML_READY||env.PUBLICATION_FOLLOW_IDS;
 if(configured&&env.PUBLICATIONS_ENABLED==="yes"&&env.DOMAIN_APPROVED==="yes"&&env.PUBLISHER&&
    u.origin==="https://patrickroziel.com"&&req.method==="GET"&&u.pathname==="/search-worker.js"&&!u.search)
   return searchModule(await continuity.fetch(req,env));
 const historical=env.OWNER_RELEASES==="yes"&&originalPaths.has(u.pathname);
 const override=pinned(env)&&Object.values(chapterPaths).includes(u.pathname);
 const document=env.PUBLICATIONS_ENABLED==="yes"&&configured&&(override||historical||!reserved.has(u.pathname))&&
   u.origin==="https://patrickroziel.com"&&u.pathname.match(/^\/(?:(fr|pl|es)\/)?(notes|scope|lights)\/([a-z0-9-]{1,160})$/);
 // Query strings never select an edition, revision or backend on public articles.
 // Keep the original request for frozen navigation and speculative RSC requests.
 if(document&&u.search){
   if(req.headers.get("rsc")==="1"&&req.headers.get("next-router-prefetch")==="1"&&u.searchParams.has("_rsc")&&req.headers.get("sec-fetch-mode")!=="navigate")return continuity.fetch(req,env);
   u.search="";
 }
 const sitemap=u.pathname==="/sitemap.xml"&&env.PUBLICATIONS_ENABLED==="yes"&&configured&&u.origin==="https://patrickroziel.com"&&!u.search&&req.method==="GET";
 if(!sitemap&&!document&&!u.pathname.startsWith("/api/publications/"))return continuity.fetch(req,env);
 if(u.origin!=="https://patrickroziel.com"||env.DOMAIN_APPROVED!=="yes"||env.PUBLICATIONS_ENABLED!=="yes"||!env.PUBLISHER||u.search)return stop(404);
 if(!["GET","HEAD"].includes(req.method))return stop(405);
 try{
   const ready=async()=>{
     const r=await env.VAULT.fetch("https://patrickroziel-media-sandbox.patrickroziel.workers.dev/ready",{redirect:"manual"});
     return r.status===200&&(await r.json()).ready===true;
   };
   if(!await ready())return stop(503);
   const read=p=>env.PUBLISHER.fetch("https://publication.internal"+p,{method:"GET",redirect:"manual"});
   if(sitemap){
     const base=await continuity.fetch(req,env);
     if(base.status!==200||!base.headers.get("content-type")?.startsWith("application/xml"))return base;
     const r=await read("/api/publications/fr/index");
     if(!r.ok)return base;
     const entries=(await r.json()).entries;
     if(!entries.length)return base;
     const xml=extendSitemap(await base.text(),entries,approvedRows(env,entries));
     return new Response(xml,{headers:base.headers});
   }
   if(env.OWNER_RELEASES==="yes"&&/^\/api\/publications\/fr\/[a-f0-9-]{36}\/asset\/[\w-]{43}$/.test(u.pathname)){
     const file=await read(u.pathname);
     if(!file.ok||!["image/jpeg","image/png","video/mp4"].includes(file.headers.get("content-type")))return stop(file.status===404?404:503);
     return new Response(req.method==="HEAD"?null:file.body,{headers:file.headers});
   }
   const lang=document?(document[1]||"en"):u.pathname.split("/")[3];
   const search=/^\/api\/publications\/(fr|en|pl|es)\/search$/.test(u.pathname);
   const feed=u.pathname.match(/^\/api\/publications\/(fr|en|pl|es)\/feed\/(notes|scope|lights)\/(0|[1-9]\d{0,3})$/);
   const resolve=document||u.pathname.match(/^\/api\/publications\/(fr|en|pl|es)\/resolve\/(notes|scope|lights)\/([a-z0-9-]{1,160})$/);
   let path=(feed||search)?"/api/publications/"+lang+"/index":u.pathname,expected;
   if(resolve){
     expected=(lang==="en"?"":"/"+lang)+"/"+resolve[2]+"/"+resolve[3];
     if(reserved.has(expected)&&!(env.OWNER_RELEASES==="yes"&&originalPaths.has(expected))&&!(pinned(env)&&Object.values(chapterPaths).includes(expected)))return stop(404);
     const index=await read("/api/publications/"+lang+"/index");
     if(index.status!==200&&document&&historical&&!override)return continuity.fetch(req,env);
     if(index.status!==200)return stop(index.status===404?404:503);
     const rows=(await index.json()).entries.filter(e=>e.path===expected&&safe(e,lang));
     if(rows.length!==1)return document&&!override&&rows.length===0?continuity.fetch(req,env):stop(404);
     if(!approvedRows(env,rows).has(rows[0].id+"@"+rows[0].revision))return stop(404);
     path=rows[0].page;
     if(!/^\/api\/publications\/(fr|en|pl|es)\/[a-f0-9-]{36}\/\d+\/page$/.test(path))return stop(503);
   }
   if(path.endsWith("/cover")||path.endsWith("/card")){
     const index=await read("/api/publications/"+lang+"/index");
     if(!index.ok)return stop(index.status===404?404:503);
     const rows=(await index.json()).entries.filter(e=>(e.cover===path||e.card===path)&&safe(e,lang));
     if(rows.length!==1||!approvedRows(env,rows).has(rows[0].id+"@"+rows[0].revision))return stop(404);
   }
   const r=await read(path);
   if(r.status===302&&path.endsWith("/cover")){
     const dest=new URL(r.headers.get("location"));
     if((dest.origin==="https://patrickroziel.com"&&dest.pathname.startsWith("/api/editorial/assets/"))||(dest.origin==="https://media.patrickroziel.com"&&dest.pathname.startsWith("/patrick-roziel/")))
       return new Response(null,{status:302,headers:{location:dest.href,"cache-control":"private,no-store"}});
   }
   if(r.status!==200)return stop(r.status===404?404:503);
   const type=r.headers.get("content-type")?.split(";")[0];
   if(!["application/json","image/jpeg","image/png"].includes(type))return stop(503);
   let body=r.body;
   if(type==="application/json"){
     const data=await r.json();
     if(path.endsWith("/index")){
       const ready=approvedRows(env,data.entries);
       const eligible=e=>safe(e,lang)&&ready.has(e.id+"@"+e.revision);
       data.entries=data.entries.filter(eligible);
       data.lights=data.lights.filter(eligible);
     }else if(!safe(data,lang)||!approvedRows(env,[data]).has(data.id+"@"+data.revision)||path!==data.page||(expected&&expected!==data.path))return stop(404);
     if(document){
       return reader(data,lang,u,req.method==="HEAD");
     }
     if(feed)body=JSON.stringify(await batch(data,lang,feed[2],Number(feed[3])));
     else if(search)body=JSON.stringify(searchIndex(data.entries));
     else body=JSON.stringify(data);
   }else if(!path.endsWith("/cover")&&!path.endsWith("/card"))return stop(503);
   if(path.endsWith("/card")&&type==="image/jpeg")return new Response(req.method==="HEAD"?null:body,{headers:{"content-type":type,"cache-control":"private, no-store","x-content-type-options":"nosniff"}});
   return new Response(req.method==="HEAD"?null:body,{headers:{"content-type":type,"cache-control":"private, no-store","x-robots-tag":"noindex","content-security-policy":"default-src 'none'; sandbox","x-content-type-options":"nosniff"}});
 }catch{return stop(503)}
}};
