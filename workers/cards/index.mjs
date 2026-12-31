// Exact, generated public routes only. No signing key, network proxy or R2 writes.
import {cards,polish} from "./manifest.mjs";
const prefix="patrick-roziel/share/20261231/";
const origin="https://patrickroziel.com";
const vault="https://patrickroziel-media-sandbox.patrickroziel.workers.dev";
const release="76b3c45332f7a8212531000e504356a2cd3ce68b";
const deny=status=>new Response(null,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}});
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function authorized(env,src){
 if(!src)return true;
 const opts={method:"HEAD",redirect:"manual",headers:{"Cache-Control":"no-cache"}};
 let r;
 if(/^\/api\/editorial\/assets\/[a-f0-9-]{36}\/[\w.-]{1,160}$/.test(src))r=await env.VAULT.fetch(vault+src,opts);
 else if(src.startsWith("https://media.patrickroziel.com/patrick-roziel/"))r=await fetch(src,{...opts,cf:{cacheTtl:0}});
 else return false;
 return r.status===200&&/^image\//i.test(r.headers.get("content-type")||"");
}
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(![origin,"https://www.patrickroziel.com","https://patrickroziel-cards.patrickroziel.workers.dev"].includes(u.origin))return deny(404);
 if(!["GET","HEAD"].includes(req.method))return deny(405);
 try{
   if(u.pathname.startsWith("/pl/notes/")){
     const base=await env.PUBLIC_SITE.fetch(new Request(origin+u.pathname+u.search,req));
     if(!Object.hasOwn(polish,u.pathname)||base.status!==200||req.method!=="GET"||!base.headers.get("content-type")?.startsWith("text/html"))return base;
     const href=origin+polish[u.pathname];
     const result=new HTMLRewriter().on('meta[property="og:image"],meta[name="twitter:image"],meta[property="og:image:secure_url"]',{element(el){el.setAttribute("content",href)}})
       .on("head",{element(el){el.append('<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">',{html:true})}}).transform(base);
     for(const k of ["etag","last-modified","content-length"])result.headers.delete(k);
     return result;
   }
   if(!Object.hasOwn(cards,u.pathname))return deny(404);
   const [key,src]=cards[u.pathname];
   const [check,obj,ok]=await Promise.all([
     env.PUBLIC_SITE.fetch(origin+"/release.json",{redirect:"manual"}),
     env.CARDS.get(prefix+key),authorized(env,src)
   ]);
   if(!ok||!obj)return deny(404);
   if(check.status!==200||(await check.json()).commit!==release)return deny(503);
   const bytes=Uint8Array.from(atob(await obj.text()),c=>c.charCodeAt(0));
   if(await hash(bytes)!==key)return deny(503);
   return new Response(req.method==="HEAD"?null:bytes,{headers:{
     "Content-Type":"image/jpeg","Content-Length":String(bytes.length),
     "Content-Language":u.pathname.split("/")[2],"X-Content-Type-Options":"nosniff",
     "Cache-Control":"private, no-store","Content-Disposition":"inline"
   }});
 }catch{return deny(503)}
}};
