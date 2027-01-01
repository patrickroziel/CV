import assert from "node:assert/strict";
import {originalPaths} from "./source-paths.mjs";
import {withPublicationLayout} from "./edition-links.mjs";
const html=()=>new Response("<head></head>",{headers:{"content-type":"text/html","etag":"stale"}});
globalThis.HTMLRewriter=class{
 on(selector,handler){
   assert.equal(selector,"head");
   handler.element({append(text){assert.ok(text.includes("preferEditions"));assert.ok(!text.includes("</script><script>"));}});
   return this;
 }
 transform(r){return new Response(r.body,r)}
};
const get=(p,headers)=>new Request("https://patrickroziel.com"+p,{headers});
for(const p of originalPaths){
 const req=get(p+"?utm_source=share"),out=withPublicationLayout(req,html());
 assert.equal(out.headers.get("x-publication-layout"),"category-editions-v1",p);
 assert.equal(out.headers.has("etag"),false);
 assert.equal(withPublicationLayout(req,out),out);
 const raw=html();
 assert.equal(withPublicationLayout(get(p,{rsc:"1"}),raw),raw);
}
for(const p of ["/","/fr/notes","/scope","/lights","/work","/api/notes/likes","/studio","/fr/scope/collections/example"]){
 const raw=html();
 assert.equal(withPublicationLayout(get(p),raw),raw);
}
console.log(originalPaths.size,"frozen publication routes checked");
