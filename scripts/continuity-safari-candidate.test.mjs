import assert from "node:assert/strict";
import worker from "./continuity-safari-candidate.mjs";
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

for(const domain of ["patrickroziel.com","www.patrickroziel.com"]){
 const send=(path,headers={},method="GET")=>worker.fetch(new Request("https://"+domain+path,{method,headers}),{...env,DOMAIN_APPROVED:"yes"});
 env.VAULT.fetch=async()=>Response.json({ready:true});
 for(const path of ["/","/fr","/notes","/scope","/work","/fr/lights","/notes?lang=es"]){
  const res=await send(path);
  assert.equal(res.status,200);
  assert.equal(res.headers.get("x-site-mode"),"read-only");
  assert.equal(res.headers.get("server-timing"),null);
  assert.equal(res.headers.get("cache-control"),"private, no-store");
  assert.equal(await res.text(),"html");
 }
 assert.equal((await send("/",{},"POST")).status,405);
 assert.equal((await send("/admin")).status,404);
 assert.equal((await send("/notes?_rsc=x",prefetch)).status,204);
 const media="/api/editorial/assets/00000000-0000-4000-8000-000000000000/x.png";
 for(const prefix of ["","/sandbox-media00000000000"]){
   env.VAULT.fetch=async u=>{assert.ok(u.endsWith(media));return new Response(null,{status:404})};
   assert.equal((await send(prefix+media+"?_rsc=1",prefetch)).status,404);
 }
 env.VAULT.fetch=async()=>Response.json({ready:false});
 assert.equal((await send("/")).status,503);
 assert.equal((await send("/notes?lang=es")).status,503);
}
console.log("APEX_WWW_OK");
