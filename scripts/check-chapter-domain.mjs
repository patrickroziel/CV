import {chapterId as id,chapterPaths as alternates} from "./chapter-two.mjs";
import gateway from "./domain-publications.mjs";
import {safe,extendSitemap} from "./publication-catalog.mjs";
import assert from "node:assert/strict";
let rows=[];
const env={DOMAIN_APPROVED:"yes",PUBLICATIONS_ENABLED:"yes",PUBLICATION_HTML_READY:id+"@12",VAULT:{fetch:()=>Response.json({ready:true})},PUBLISHER:{fetch:url=>Response.json(url.endsWith("/index")?{entries:rows}:rows[0])}};
const get=path=>gateway.fetch(new Request("https://patrickroziel.com"+path),env);
for(const [lang,path] of Object.entries(alternates)){
 const row={id,lang,section:"notes",alternates,path,historical:true,revision:12,title:"Test",page:"/api/publications/"+lang+"/"+id+"/12/page",html:"<article><h2>Test</h2><p></p><p>Correction</p></article>"};
 rows=[row];
 assert(!safe({...row,historical:false},lang));
 assert(!safe({...row,id:crypto.randomUUID()},lang));
 assert(!safe({...row,alternates:{...alternates,pl:"/pl/notes/other"}},lang));
 const result=await get(path);
 assert.equal(result.status,200);
 assert.match(await result.text(),/Correction/);
 if(lang==="fr")assert.equal((extendSitemap("<urlset></urlset>",rows,new Set([id+"@12"])).match(/<loc>/g)||[]).length,1);
 rows=[{...row,revision:13}];assert.equal((await get(path)).status,404);
 rows=[];assert.equal((await get(path)).status,404);
}
console.log("Chapter 2 pinned routes and withdrawal OK");
