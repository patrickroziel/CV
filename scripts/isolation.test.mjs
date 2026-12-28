import test from "node:test";
import assert from "node:assert/strict";
import vault from "./media-vault.mjs";
import reader from "./build-reader.mjs";
const url="https://sandbox.invalid/api/editorial/assets/"+crypto.randomUUID()+"/image.png";
const tag='"e023eeb9bbe6150da1a9846821fb841e"';
test("Reader rejects anonymous and out-of-scope requests",async()=>{
 for(const r of [new Request("https://test/"+ "a".repeat(64)),new Request("https://test/private",{headers:{authorization:"Bearer test"}})])
   assert.equal((await reader.fetch(r,{KEY:"test"})).status,404);
});
test("Vault round trip, missing permission, revocation and outage",async t=>{
 const old=global.fetch;
 t.after(()=>global.fetch=old);
 const db=new Map();
 const env={IMPORT_SECRET:"test",MEDIA_SANDBOX_KEY:btoa("x".repeat(32)),SHADOW:{
   put:async(k,v)=>db.set(k,v),get:async k=>db.has(k)?new Response(db.get(k)):null
 }};
 global.fetch=async(_,o)=>o.method==="HEAD"?new Response(null,{headers:{etag:tag}}):new Response("sample",{headers:{"Content-Type":"image/png"}});
 const read=()=>vault.fetch(new Request(url),env);
 assert.equal((await read()).status,404);
 const meta=await (await vault.fetch(new Request(url,{method:"POST",headers:{authorization:"Bearer test"}}),env)).json();
 db.set("patrick-roziel/sandbox/approved-assets-v1/active",JSON.stringify({entries:{[new URL(url).pathname]:meta},etag:tag}));
 assert.equal(await (await read()).text(),"sample");
 for(const headers of [{etag:"changed"},{etag:tag,age:"1"},{etag:tag,"cf-cache-status":"HIT"}]){
   global.fetch=async()=>new Response(null,{headers});
   assert.equal((await read()).status,404);
 }
 global.fetch=async()=>{throw Error("offline")};
 assert.equal((await read()).status,404);
});
test("Block production and Vercel during render",async()=>{
 await import("./no-vercel.cjs");
 for(const host of ["patrickroziel.com","www.patrickroziel.com","preview.vercel.app","api.vercel.com"])
   await assert.rejects(fetch("https://"+host),/Origin offline/);
});
