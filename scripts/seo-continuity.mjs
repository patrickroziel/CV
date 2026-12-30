// Separate candidate. No production change unless explicitly enabled on the approved domain.
import site from "./continuity-safari-candidate.mjs";
import {release,routes} from "./seo-approved.mjs";
const origin="https://patrickroziel.com";
const allowed=new Set(routes);
const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(p=>"<url><loc>"+origin+p+"</loc></url>").join("")+"</urlset>";
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(env.SEO_RELEASE!==release||env.DOMAIN_APPROVED!=="yes"||u.origin!==origin||!["GET","HEAD"].includes(req.method)||u.search)
   return site.fetch(req,env);
 if(["/robots.txt","/sitemap.xml"].includes(u.pathname)){
   const sitemap=u.pathname==="/sitemap.xml";
   const check=await site.fetch(new Request(origin+"/release.json"),env);
   if(check.status!==200||(await check.json()).commit!==release)
     return new Response(null,{status:503,headers:{"Cache-Control":"no-store"}});
   return new Response(req.method==="HEAD"?null:sitemap?xml:"User-agent: *\nAllow: /\nSitemap: "+origin+"/sitemap.xml\n",
    {headers:{"Content-Type":sitemap?"application/xml; charset=utf-8":"text/plain; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }
 const r=await site.fetch(req,env);
 if(!allowed.has(u.pathname)||r.status!==200||!/^text\/html\b/i.test(r.headers.get("content-type")||""))return r;
 const h=new Headers(r.headers);
 h.delete("x-robots-tag");
 return new Response(r.body,{headers:h});
}};
