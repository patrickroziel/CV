import assert from "node:assert/strict";
import gateway from "./domain-publications.mjs";
const seen=[];
const env={OWNER_RELEASES:"yes",PUBLICATIONS_ENABLED:"yes",DOMAIN_APPROVED:"yes",
 VAULT:{fetch:()=>Response.json({ready:true})},
 PUBLISHER:{fetch:url=>{seen.push(url);return new Response(null,{status:404})}}};
const get=(p,method="GET")=>gateway.fetch(new Request("https://patrickroziel.com"+p,{method}),env);
for(const [prefix,l] of [["fr/","fr"],["","en"],["pl/","pl"],["es/","es"]]){
 for(const section of ["notes","scope","lights"]){
   for(const q of ["utm_source=chatgpt.com","card=1","lang=fr","preview=1&revision=8&url=https://example.org"]){
     for(const method of ["GET","HEAD"]){
       await get("/"+prefix+section+"/example?"+q,method);
       assert.deepEqual(seen.splice(0),["https://publication.internal/api/publications/"+l+"/index"]);
     }
   }
 }
}
for(const p of ["/api/publications/fr/index?card=1","/api/publications/es/search?lang=fr","/studio?utm_source=x","/api/private?card=1"]){
 assert.equal((await get(p)).status,404);
}
assert.equal((await get("/fr/notes/example?card=1","POST")).status,405);
assert.equal(seen.length,0);
