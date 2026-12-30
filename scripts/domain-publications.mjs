import continuity from "./seo-continuity.mjs";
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
   const r=await env.PUBLISHER.fetch("https://publication.internal"+u.pathname,{method:"GET",redirect:"manual"});
   if(r.status!==200)return stop(r.status===404?404:503);
   const type=r.headers.get("content-type")?.split(";")[0];
   if(!["application/json","image/jpeg","image/png"].includes(type))return stop(503);
   return new Response(req.method==="HEAD"?null:r.body,{headers:{"content-type":type,"cache-control":"private, no-store","x-robots-tag":"noindex","content-security-policy":"default-src 'none'; sandbox","x-content-type-options":"nosniff"}});
 }catch{return stop(503)}
}};
