import continuity from "./seo-continuity.mjs";
import {routes} from "./seo-approved.mjs";
const reserved=new Set(routes);
const languages=["fr","en","pl","es"];
function safe(row,lang){
 return row.lang===lang&&row.path===row.alternates?.[lang]&&languages.every(l=>{
   const path=row.alternates[l];
   return typeof path==="string"&&path.startsWith((l==="en"?"":"/"+l)+"/"+row.section+"/")&&!reserved.has(path)&&/^\/(?:(?:fr|es|pl)\/)?(?:notes|scope|lights)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path);
 });
}
const stop=status=>new Response(null,{status,headers:{"cache-control":"private, no-store","x-robots-tag":"noindex"}});
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(!u.pathname.startsWith("/api/publications/"))return continuity.fetch(req,env);
 if(u.origin!=="https://patrickroziel.com"||env.DOMAIN_APPROVED!=="yes"||env.PUBLICATIONS_ENABLED!=="yes"||!env.PUBLISHER||u.search)return stop(404);
 if(!["GET","HEAD"].includes(req.method))return stop(405);
 try{
   const ready=async()=>{
     const r=await env.VAULT.fetch("https://patrickroziel-media-sandbox.patrickroziel.workers.dev/ready",{redirect:"manual"});
     return r.status===200&&(await r.json()).ready===true;
   };
   if(!await ready())return stop(503);
   const read=p=>env.PUBLISHER.fetch("https://publication.internal"+p,{method:"GET",redirect:"manual"});
   const lang=u.pathname.split("/")[3];
   const feed=u.pathname.match(/^\/api\/publications\/(fr|en|pl|es)\/feed\/(notes|scope|lights)\/(0|[1-9]\d{0,3})$/);
   const resolve=u.pathname.match(/^\/api\/publications\/(fr|en|pl|es)\/resolve\/(notes|scope|lights)\/([a-z0-9-]{1,160})$/);
   let path=feed?"/api/publications/"+lang+"/index":u.pathname,expected;
   if(resolve){
     expected=(lang==="en"?"":"/"+lang)+"/"+resolve[2]+"/"+resolve[3];
     if(reserved.has(expected))return stop(404);
     const index=await read("/api/publications/"+lang+"/index");
     if(index.status!==200)return stop(index.status===404?404:503);
     const rows=(await index.json()).entries.filter(e=>e.path===expected&&safe(e,lang));
     if(rows.length!==1)return stop(404);
     path=rows[0].page;
     if(!/^\/api\/publications\/(fr|en|pl|es)\/[a-f0-9-]{36}\/\d+\/page$/.test(path))return stop(503);
   }
   const r=await read(path);
   if(r.status!==200)return stop(r.status===404?404:503);
   const type=r.headers.get("content-type")?.split(";")[0];
   if(!["application/json","image/jpeg","image/png"].includes(type))return stop(503);
   let body=r.body;
   if(type==="application/json"){
     const data=await r.json();
     if(path.endsWith("/index")){
       data.entries=data.entries.filter(e=>safe(e,lang));
       data.lights=data.lights.filter(e=>safe(e,lang));
     }else if(!safe(data,lang)||(expected&&expected!==data.path))return stop(404);
     if(feed){
       const section=feed[2],offset=Number(feed[3])*24;
       const rows=section==="lights"?data.lights:data.entries.filter(e=>e.section===section);
       // Send only the requested language and page. Do not mix the snapshot with the frozen site.
       const items=rows.slice(offset,offset+24).map(({alternates,...card})=>card);
       body=JSON.stringify({lang,section,items,total:rows.length,next:offset+items.length<rows.length?Number(feed[3])+1:null});
     }else body=JSON.stringify(data);
   }else if(!path.endsWith("/cover"))return stop(503);
   return new Response(req.method==="HEAD"?null:body,{headers:{"content-type":type,"cache-control":"private, no-store","x-robots-tag":"noindex","content-security-policy":"default-src 'none'; sandbox","x-content-type-options":"nosniff"}});
 }catch{return stop(503)}
}};
