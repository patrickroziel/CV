import {adapt,attach,selected} from "./frozen-feed.mjs";
import lab from "./navigation-lab.mjs";
import gateway from "./domain-publications.mjs";
import {release} from "./seo-approved.mjs";
const origin="https://patrickroziel-safari-lab.patrickroziel.workers.dev";
export default {async fetch(req,env,ctx){
 const u=new URL(req.url);
 if(u.origin!==origin)return new Response(null,{status:404});
 if(u.search==="?v2=1"&&req.method==="GET"&&!req.headers.has("rsc")&&
    (selected(u.pathname)||/^\/(fr\/)?(notes|scope|lights)$/.test(u.pathname))){
    const r=await lab.fetch(new Request(origin+u.pathname),env,ctx);
    if(!r.ok)return r;
    return selected(u.pathname)?adapt(u.pathname,r):attach(r);
 }
 if(!u.pathname.startsWith("/api/publications/")&&!/^\/(?:(?:fr|pl|es)\/)?(?:notes|scope|lights)\/v2-test-[a-z]{2}-\d+$/.test(u.pathname)&&u.pathname!=="/search-worker.js"&&u.pathname!=="/sitemap.xml")return lab.fetch(req,env,ctx);
 if(!["GET","HEAD"].includes(req.method)||u.search)return new Response(null,{status:404});
 const target=new Request("https://patrickroziel.com"+u.pathname,{method:req.method});
 const result=await gateway.fetch(target,{...env,DOMAIN_APPROVED:"yes",PUBLICATIONS_ENABLED:"yes",PUBLICATION_FOLLOW_IDS:env.TEST_IDS,SEO_RELEASE:release});
 const headers=new Headers(result.headers);
 headers.set("X-Robots-Tag","noindex, nofollow");
 headers.set("Cache-Control","private, no-store");
 return new Response(result.body,{status:result.status,headers});
}};
