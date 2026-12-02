import assert from "node:assert/strict";
import test from "node:test";
import { readCacheableSnapshot } from "../src/lib/server/cacheable-snapshot";
test("isolated deployments without storage use the deliberate build snapshot",async()=>{
 let calls=0;
 const value=await readCacheableSnapshot(false,async()=>{calls++;return 42;},()=>1);
 assert.equal(value,1);assert.equal(calls,0);
});
test("configured storage returns current data without consulting fallback",async()=>{
 const snapshot={revision:113,data:{socialPosts:[]}};
 assert.equal(await readCacheableSnapshot(true,async()=>snapshot,()=>{throw Error("unexpected fallback")}),snapshot);
});
test("missing configured storage fails instead of populating cache",async()=>{
 await assert.rejects(readCacheableSnapshot(true,async()=>null,()=>1),/R2/);
});
test("network and decryption errors propagate rather than caching stale content",async()=>{
 for(const error of [new Error("network"),new Error("decryption")]){
   await assert.rejects(readCacheableSnapshot(true,async()=>{throw error;},()=>1),error);
 }
});
