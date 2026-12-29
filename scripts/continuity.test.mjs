import assert from "node:assert/strict";
import worker from "./continuity-worker.mjs";
const host="https://patrickroziel-continuity.patrickroziel.workers.dev";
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
assert.equal(count,2);
console.log("READ_ONLY_OK");