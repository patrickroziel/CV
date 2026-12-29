import assert from "node:assert/strict";
import worker from "./safari-lab.mjs";
const host="https://patrickroziel-safari-lab.patrickroziel.workers.dev";
let ready=true,count=0;
const env={VAULT:{fetch:async()=>Response.json({ready})},SITE:{fetch:async(url,opt)=>{
 assert.ok(!url.includes("example-img"));assert.ok(!opt.headers);assert.ok(!url.includes("private"));count++;return new Response("html",{headers:{"set-cookie":"bad"}})
}}};
const check=async(path,status,method="GET",origin=host)=>{
 const r=await worker.fetch(new Request(origin+path,{method,headers:{cookie:"private",authorization:"private"}}),env);
 assert.equal(r.status,status);assert.equal(r.headers.get("set-cookie"),null);
};
await check("/",404,"GET","https://patrickroziel.com");
await check("/api/editorial/mcp",404);
await check("/fr/notes",405,"POST");
await check("/fr/notes?token=private",200);
await check("/fr/lights/example-img-https%3A%2F%2Fmedia.patrickroziel.com%2Fimg.png",200);
await check("/api/unknown%2Ftest",404);
ready=false;
await check("/fr/notes",503);
await check("/search-fr.json",503);
assert.equal(count,3);
let release;
env.VAULT.fetch=()=>new Promise(resolve=>{release=resolve});
let done=false;
const pending=check("/",503).then(()=>{done=true});
await new Promise(r=>setTimeout(r,5));
assert.equal(done,false);assert.equal(count,4);
release(Response.json({ready:false}));await pending;
env.VAULT.fetch=async()=>{throw Error("offline")};
await check("/",503);
await check("/fr/notes?lang=es",503);
assert.equal(count,5);
console.log("READ_ONLY_OK");
const prefetch={RSC:"1","Next-Router-Prefetch":"1"};
const probe=await worker.fetch(new Request(host+"/notes?_rsc=test",{headers:prefetch}),env);
assert.equal(probe.status,204);assert.equal(await probe.text(),"");
await check("/notes?_rsc=test",503);
assert.equal((await worker.fetch(new Request(host+"/notes?_rsc=test",{headers:{...prefetch,"Sec-Fetch-Mode":"navigate"}}),env)).status,503);
