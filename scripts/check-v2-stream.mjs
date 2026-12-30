import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import assert from "node:assert/strict";
import {batch,extendSitemap,searchIndex} from "./publication-catalog.mjs";
const code=["post-taxonomy","v2-feed"].map(n=>readFileSync(new URL("../src/lib/"+n+".ts",import.meta.url),"utf8").replace(/^import .*$/gm,"")).join("\n");
const {initialStream,appendPart}=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(code)).toString("base64"));
for(const section of ["notes","scope"])for(const lang of ["fr","en","pl","es"]){
 const entries=Array.from({length:49},(_,i)=>{
   const alternates=Object.fromEntries(["fr","en","pl","es"].map(l=>[l,(l==="en"?"":"/"+l)+"/"+section+"/test-"+l+"-"+i]));
   return {id:crypto.randomUUID(),title:"test "+i,summary:"<unsafe>",path:alternates[lang],alternates,lang,section,revision:1,publishedAt:"2026-12-30T00:00:00Z"};
 });
 const data={entries,lights:[]};
 let state=initialStream();
 for(const page of [0,1,2]){
   const payload=await batch(data,lang,section,page);
   assert.equal(payload.items.length,page===2?1:24);
   assert.ok(!JSON.stringify(payload).includes("alternates"));
   state=appendPart(state,payload,section,lang,new Set());
   assert.equal(state.posts.length,[24,48,49][page]);
 }
 assert.equal(state.next,null);
 assert.equal(state.posts[0].description,"&lt;unsafe&gt;");
 assert.equal(new Set(state.posts.map(x=>x.id)).size,49);
 assert.equal(Object.keys(state.links).length,49);
 const old=appendPart(initialStream(),await batch(data,lang,section,0),section,lang,new Set([entries[0].id]));
 assert.equal(old.posts.length,23);
 entries.shift();
 assert.equal(appendPart(old,await batch(data,lang,section,1),section,lang,new Set()).posts.length,0);
 assert.equal(searchIndex(entries).length,48);
 if(lang==="fr"){
   const empty="<urlset></urlset>";
   const ready=new Set([entries[0].id+"@1"]);
   assert.equal(extendSitemap(empty,entries,ready).split("<url>").length,5);
   entries[0].revision++;
   assert.equal(extendSitemap(empty,entries,ready),empty);
 }
}
console.log("8 localized feeds, 24+24+1, cursor invalidation, canonical links and SEO gate OK");
