// Dedicated read-only entry point. No R2 binding, no origin fallback, no write API.
const preview="patrickroziel-safari-lab.patrickroziel.workers.dev";
const sandbox="https://patrickroziel-dynamic-sandbox.patrickroziel.workers.dev";
const shared={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff","X-Site-Mode":"read-only","Referrer-Policy":"strict-origin-when-cross-origin"};
const stop=(status,message="Lecture seule")=>new Response(message,{status,headers:{...shared,"Content-Type":"text/plain; charset=utf-8",...(status===503?{"Retry-After":"120"}:{})}});
async function approved(env){
 const r=await env.VAULT.fetch("https://patrickroziel-media-sandbox.patrickroziel.workers.dev/ready",{redirect:"manual"});
 return r.status===200&&(await r.json()).ready===true;
}
export default {async fetch(req,env){
 try{
   const url=new URL(req.url),p=url.pathname;
   if(url.protocol!=="https:"||url.hostname!==preview)return stop(404);
   if(!["GET","HEAD"].includes(req.method))return stop(405);
   // Lights IDs may embed a percent-encoded media URL. Never fetch the embedded URL.
   // Keep the address in the browser, serve only the corresponding gallery shell.
   const gallery=p.match(/^(\/(?:fr\/)?lights)\/[^/]{1,2048}$/);
   if(!gallery&&(/%2f|%5c|%00|%2e|\/\//i.test(p)))return stop(404);
   if(p==="/robots.txt")return stop(200,"User-agent: *\nDisallow: /\n");
   // Frozen HTML has no RSC endpoint. Do not send page bodies to speculative Next requests.
   if(req.method==="GET"&&req.headers.get("rsc")==="1"&&req.headers.get("next-router-prefetch")==="1"&&url.searchParams.has("_rsc")&&!p.startsWith("/api/")&&!p.startsWith("/sandbox-media")&&req.headers.get("sec-fetch-mode")!=="navigate")
     return new Response(null,{status:204,headers:{...shared,Vary:"RSC, Next-Router-Prefetch"}});
   const asset=p.match(/^\/(?:sandbox-media00000000000\/)?(api\/editorial\/assets\/[a-f0-9-]{36}\/[\w.-]{1,160})$/);
   const staticFile=p.startsWith("/_next/static/");
   if(!asset&&p.startsWith("/api/")&&!/^\/api\/(?:modules\/lights\/(?:fr|en|pl|es)\/(?:index|\d{1,4})|media\/photo)$/.test(p))return stop(404);
   if(/^\/(?:studio|admin|login|guard|backoffice|preview|\.well-known|baseline-lights|measure-lights)(?:[/.]|$)/.test(p))return stop(404);
   const target=new URL(sandbox);
   target.pathname=gallery?gallery[1]:p;
   for(const k of ["lang","src","url","w","q","part","category","page","card"])if(url.searchParams.has(k))target.searchParams.set(k,url.searchParams.get(k));
   const opt={redirect:"manual",method:req.method};
   const start=Date.now();
   let vaultMs=0,siteMs=0;
   const check=async()=>{try{return await approved(env)}catch{return false}finally{vaultMs=Date.now()-start}};
   const load=async()=>{const t=Date.now();try{return await env.SITE.fetch(target.href,opt)}finally{siteMs=Date.now()-t}};
   const unavailable=()=>stop(503,"Vérification des publications temporairement indisponible.");
   let r;
   if(asset)r=await env.VAULT.fetch("https://patrickroziel-media-sandbox.patrickroziel.workers.dev/"+asset[1],opt);
   else if(staticFile)r=await load();
   else if(["/","/fr","/notes","/fr/notes","/scope","/fr/scope","/work","/fr/work","/lights","/fr/lights"].includes(p)&&!url.search){
     // Fetch only a public, frozen shell. No bytes leave this Worker before authorization.
     const [valid,result]=await Promise.all([check(),load().catch(()=>null)]);
     if(!valid){if(result?.body)await result.body.cancel();return unavailable()}
     if(!result)return stop(503);
     r=result;
   }else{
     if(!await check())return unavailable();
     if(p==="/archive")r=await env.ARCHIVE.fetch("https://patrickroziel-migration.patrickroziel.workers.dev/archive",opt);
     else r=await load();
   }
   if(r.status>=500)return stop(503);
   const h=new Headers(r.headers);
   h.delete("set-cookie");
   h.set("Server-Timing","vault;dur="+vaultMs+", site;dur="+siteMs+", gate;dur="+(Date.now()-start));
   if(h.has("location")){
     const dest=new URL(h.get("location"),target);
     if(dest.origin===sandbox)h.set("location",url.origin+dest.pathname+dest.search+dest.hash);
     else if(dest.origin!=="https://media.patrickroziel.com")return stop(404);
   }
   for(const [k,v] of Object.entries(shared))if(!staticFile||k!=="Cache-Control")h.set(k,v);
   return new Response(req.method==="HEAD"?null:r.body,{status:r.status,headers:h});
 }catch{return stop(503)}
}};
