import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { publishShadow } from "../src/lib/server/shadow-publish";
import { restore } from "./modular-v2";
async function run(){
 const initial=JSON.parse(readFileSync(".shadow/public.json","utf8"));
 const objects=new Map<string,any>();
 let current:any=null;
 let fail=false;
 const store:Parameters<typeof publishShadow>[0]={
   current:async()=>current,
   create:async(k,v)=>{if(objects.has(k))assert.deepEqual(objects.get(k),v);objects.set(k,v)},
   activate:async(value,etag)=>{
     if(fail||etag!==(current?.etag??null))throw Error("conflict");
     current={value,etag:String(value.revision)};
   }
 };
 const files=()=>new Map<string,string>(Object.entries(current.value.entries).map(([k,v])=>[k,objects.get("object-"+v)] as [string,string]));
 const media=()=>JSON.parse(files().get("media/dependencies")!);
 await publishShadow(store,initial,1);
 assert.equal(Object.keys(media()).length,113);
 const snapshot=structuredClone(initial);
 const id=crypto.randomUUID();
 const path="/api/editorial/assets/"+crypto.randomUUID()+"/test.png";
 const post={...structuredClone(initial.socialPosts[0]),id,visible:true,title:{fr:"Test",en:"Test",pl:"Test",es:"Test"},description:{fr:path}};
 snapshot.socialPosts.push(post);
 await publishShadow(store,snapshot,2);
 assert.ok(media()[path]);
 post.title.pl="Zmiana";
 const changes=await publishShadow(store,snapshot,3);
 assert.ok(changes.some(k=>k.endsWith("/"+id+"/pl")));
 assert.ok(!changes.includes("work")&&!changes.includes("media/dependencies"));
 assert.deepEqual(restore(files()),snapshot);
 assert.deepEqual(await publishShadow(store,initial,2),[]);
 fail=true;
 await assert.rejects(publishShadow(store,initial,4),/conflict/);
 assert.ok(media()[path]);
 fail=false;
 await publishShadow(store,initial,4);
 assert.ok(!media()[path]);
 await publishShadow(store,snapshot,5);
 assert.deepEqual(restore(files()),snapshot);
 await publishShadow(store,initial,6);
 assert.deepEqual(restore(files()),initial);
 console.log("Lifecycle OK",changes.length,"changed modules, 113 original references");
}
run().catch(e=>{console.error("Lifecycle failure",e.code,e.stack?.split("\n").filter((x:string)=>x.includes(" at ")).slice(-3));process.exitCode=1});
