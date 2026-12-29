import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {remoteLabStore} from "../src/lib/server/editorial/remote-lab";
import {syncMedia,availableMedia} from "../src/lib/server/isolated-media";
const raw=remoteLabStore(crypto.randomUUID());
async function main(){
 const input=readFileSync(".shadow/public.json","utf8");
 const paths=[...new Set(input.match(/\/api\/editorial\/assets\/[0-9a-f-]{36}\/[\w.-]+/g)||[])];
 assert.equal(paths.length,113);
 let etag:string|null=null;
 for(const revision of [1,2,3,4]){
   await raw.write("portfolio",{revision},etag);
   etag=(await raw.read("portfolio"))!.etag;
   assert.equal((await availableMedia(raw,paths)).length,0);
   const grants=await syncMedia(raw,etag,revision,paths,revision===3?paths.slice(1):paths);
   const check=await availableMedia(raw,paths);
   assert.equal(check.length,revision<3?113:112);
   assert.ok(check.every((k,i)=>k===paths[revision<3?i:i+1]));
   console.log("R2_GRANTS",revision,check.length,grants.revoked.length);
 }
 await assert.rejects(syncMedia(raw,etag!,3,paths,paths),/Stale/);
 console.log("R2_GRANTS_OK");
}
main().catch(e=>{console.error("R2_GRANTS_FAILED",e.name,e.code);process.exitCode=1});
