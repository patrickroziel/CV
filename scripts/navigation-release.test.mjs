import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import worker from "./navigation-release.mjs";
import {release,routes} from "./seo-approved.mjs";
const html='<head><script src="/sandbox-nav.js"></script></head><main>section</main>';
const pages=new Map();
const nav='<script src="/sandbox-nav.js"></script>';
let ready=true,asset=false;
const env={DOMAIN_APPROVED:"yes",SEO_RELEASE:release,VAULT:{fetch:async u=>{
 if(u.endsWith("/ready"))return Response.json({ready});
 return new Response(asset?"permitted":null,{status:asset?200:404,headers:{"content-type":"image/png"}})
}},SITE:{fetch:async url=>{
 const p=new URL(url).pathname;
 if(p==="/release.json")return Response.json({commit:release});
 if(p.startsWith("/_next/static/"))return new Response("chunk",{headers:{"content-type":p.endsWith(".js")?"text/javascript":"text/css"}});
 return new Response(pages.get(p)||html,{headers:{"content-type":"text/html","etag":"upstream"}});
}}};
const get=(p,headers={},method="GET")=>worker.fetch(new Request("https://patrickroziel.com"+p,{method,headers}),env);
let inserted;
globalThis.HTMLRewriter=class{
 on(selector,handler){assert.equal(selector,'head script[src="/sandbox-nav.js"]');this.handler=handler;return this}
 transform(r){
   this.handler.element({replace(s,options){assert.ok(options.html);inserted=s}});
   return new Response(r.body.pipeThrough(new TextDecoderStream()).pipeThrough(new TransformStream({
     start(){this.body=""},transform(s){this.body+=s},flush(c){c.enqueue(new TextEncoder().encode(this.body.replace(nav,()=>inserted)))}
   })),{headers:r.headers});
 }
};
for(const prefix of ["/","/fr/"])for(const section of ["notes","scope","work","lights"]){
 const p=prefix+section;
 const source=process.argv[2]?readFileSync(process.argv[2]+p.replaceAll("/","_").replace(/^_/,"/"),"utf8"):html;
 assert.equal(source.split(nav).length,2);
 pages.set(p,source);
 const r=await get(p),result=await r.text();
 assert.equal(r.status,200);assert.equal(r.headers.has("etag"),false);
 assert.match(r.headers.get("cache-control"),/no-store/);
 assert.ok(inserted.includes("location.assign")&&!inserted.includes("sessionStorage"));
 assert.ok(result.replace(inserted,nav)===source,p);
}
for(const p of routes)assert.equal((await get(p)).headers.has("x-robots-tag"),false,p);
assert.equal(routes.length,257);
assert.deepEqual([...((await (await get("/sitemap.xml")).text()).matchAll(/<loc>https:\/\/patrickroziel.com([^<]*)<\/loc>/g))].map(m=>m[1]),routes);
assert.match(await(await get("/robots.txt")).text(),/Allow: \//);
for(const ext of ["js","css"])assert.match((await get("/_next/static/chunks/0wt4bx7eya5il."+ext)).headers.get("cache-control"),/immutable/);
const a="/api/editorial/assets/00000000-0000-0000-0000-000000000000/test.png";
asset=true;assert.match((await get(a)).headers.get("cache-control"),/no-store/);
asset=false;assert.equal((await get(a)).status,404);
assert.equal((await get("/fr/notes",{},"POST")).status,405);
assert.equal((await get("/fr/scope?_rsc=x",{rsc:"1","next-router-prefetch":"1","sec-fetch-mode":"cors"})).status,204);
assert.equal((await get("/fr/scope?_rsc=x",{rsc:"1","next-router-prefetch":"1","sec-fetch-mode":"navigate"})).status,200);
ready=false;
for(const p of ["/fr/notes","/scope","/robots.txt","/sitemap.xml"])assert.equal((await get(p)).status,503);
console.log("8 templates, 257 routes, sitemap, robots, cache, revocation and RSC OK");
