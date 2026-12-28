import {readFile,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
const origin="https://patrickroziel-media-sandbox.patrickroziel.workers.dev";
const file=".shadow/public.json";
const source=await readFile(file,"utf8");
const paths=[...new Set(source.match(/\/api\/editorial\/assets\/[0-9a-f-]{36}\/[\w.-]+/g)||[])];
assert.equal(paths.length,113);
async function verify(){
 while(paths.length){
   const response=await fetch(origin+paths.pop(),{method:"HEAD",redirect:"error",signal:AbortSignal.timeout(15000)});
   assert.equal(response.status,200,"Vault offline or revoked");
   assert.match(response.headers.get("cache-control")||"",/no-store/);
   assert.ok(Number(response.headers.get("content-length"))>0);
 }
}
await Promise.all([verify(),verify(),verify()]);
console.log("Verified 113 guarded media without Vercel");
await writeFile(file,source.replaceAll("https://patrickroziel.com/api/editorial/assets/",origin+"/api/editorial/assets/"));
