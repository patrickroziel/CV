// Isolated public-read preview only. No R2, auth, DNS, writes or new media grants.
import {restoreMediaResponse} from "./media-hydration.mjs";
const HOST="patrickroziel-media-hydration-lab.patrickroziel.workers.dev";
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.hostname!==HOST||u.protocol!=="https:")return new Response(null,{status:404});
 if(!["GET","HEAD"].includes(req.method))return new Response(null,{status:405});
 if(/^\/(?:studio|admin|login|guard|backoffice|preview|\.well-known|archive)(?:[/.]|$)/i.test(u.pathname))return new Response(null,{status:404});
 const h=new Headers(req.headers);
 for(const k of ["cookie","authorization","host","origin","referer"])h.delete(k);
 const target=new URL(u.pathname+u.search,"https://patrickroziel.com");
 if(target.origin!=="https://patrickroziel.com")return new Response(null,{status:404});
 let response=await env.PRODUCTION.fetch(new Request(target,{method:req.method,headers:h,redirect:"manual"}));
 if(req.method==="GET")response=await restoreMediaResponse(response,u.origin);
 const headers=new Headers(response.headers);
 headers.set("X-Robots-Tag","noindex, nofollow");
 headers.set("Cache-Control","private, no-store");
 headers.delete("set-cookie");
 headers.set("X-Media-Hydration-Lab","canonical-v1");
 if(headers.has("location")){
   const dest=new URL(headers.get("location"),target);
   if(dest.origin===target.origin)headers.set("location",u.origin+dest.pathname+dest.search+dest.hash);
 }
 return new Response(req.method==="HEAD"?null:response.body,{status:response.status,headers});
}};
