import {restoreMediaResponse} from "./media-hydration.mjs";
import gateway from "./domain-publications.mjs";
import site from "./navigation-release.mjs";
import {selected,adapt,attach} from "./frozen-feed.mjs";
const original={async fetch(req,env){
 const u=new URL(req.url);
 if(env.OWNER_RELEASES!=="yes"||env.DOMAIN_APPROVED!=="yes"||env.PUBLICATIONS_ENABLED!=="yes"||
    u.origin!=="https://patrickroziel.com"||req.method!=="GET"||req.headers.has("rsc"))return gateway.fetch(req,env);
 if(selected(u.pathname)&&["?v2=1","?v2=2","?v2=3"].includes(u.search)){
   const r=await site.fetch(new Request(u.origin+u.pathname),env);
   if(r.ok)try{
     const updated=await adapt(u.pathname,r.clone());
     if(updated.ok)return updated;
   }catch{}
   return r;
 }
 const hub=u.pathname.match(/^\/(?:(fr|es|pl)\/)?(notes|scope|lights)\/?$/);
 const search=u.pathname==="/search-worker.js";
 if(!hub&&!search)return gateway.fetch(req,env);
 try{
   const r=await env.PUBLISHER.fetch("https://publication.internal/api/publications/fr/index");
   if(r.ok){
     const data=await r.json();
     const section=hub?.[2];
     if((section==="lights"?data.lights:data.entries).some(e=>e.ownerReleased&&(search||section==="lights"||section===e.section))){
       if(search)return gateway.fetch(req,env);
       const page=await site.fetch(req,env);
       if(page.ok&&page.headers.get("content-type")?.startsWith("text/html"))return attach(page);
       return page;
     }
   }
 }catch{}
 return site.fetch(req,env);
}};

export default {async fetch(req,env){const response=await original.fetch(req,env);return req.method==="GET"&&!req.headers.has("rsc")?restoreMediaResponse(response):response;}};

