import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.mjs';
import {cards} from './manifest.mjs';
const path=Object.keys(cards).find(p=>cards[p][1].startsWith('/api/editorial/assets/'));
const get=(p=path,method="GET")=>worker.fetch(new Request("https://patrickroziel.com"+p,{method}),env);
let allow=false,active=true;
const env={
 PUBLIC_SITE:{fetch:async()=>Response.json({commit:active?"76b3c45332f7a8212531000e504356a2cd3ce68b":"other"})},
 CARDS:{get:async()=>({text:async()=>"YWJj"})},
 VAULT:{fetch:async(url,opts)=>{
   assert.equal(new URL(url).pathname,cards[path][1]);
   assert.equal(opts.method,"HEAD");
   return new Response(null,{status:allow?200:404,headers:{"content-type":"image/jpeg"}});
 }}
};
test("revoked cover denies even with a stored card",async()=>{
 for(const method of ["GET","HEAD"]){
  const r=await get(path,method);assert.equal(r.status,404);assert.equal(await r.text(),"");
 }
});
test("no fallthrough, corrupt object and stale release fail closed",async()=>{
 assert.equal((await get("/cards/unknown.jpg")).status,404);
 assert.equal((await get(path,"POST")).status,405);
 allow=true;
 assert.equal((await get()).status,503);
 active=false;
 assert.equal((await get()).status,503);
});
