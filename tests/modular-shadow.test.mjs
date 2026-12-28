import test from "node:test";
import assert from "node:assert/strict";
import {publish,read} from "../scripts/modular-shadow.mjs";
const url="https://media.patrickroziel.com/patrick-roziel/test.jpg";
const post={universe:"notes",visible:true,id:"a",description:{fr:"bonjour",en:"hello"},inlineMedia:[{type:"image",url}]};
const data={projects:[],featureVideos:[],lightNotes:[],socialPosts:[post,{...post,id:"b",contentHidden:true},{...post,id:"c",visible:false}]};
function fake(){
 const map=new Map();
 return {map,async get(k){return map.get(k)},async put(k,s,{onlyIf:c}){
 const old=map.get(k);
 if(c.etagMatches?old?.etag!==c.etagMatches:old)return null;
 const obj={etag:String(Math.random()),json:async()=>JSON.parse(s)};
 map.set(k,obj);return obj;
 }};
}
test("languages, hidden posts, removal, rollback history",async()=>{
 const b=fake(), version=await publish(b,data,1);
 assert.equal((await read(b,"notes/a/en")).body,"hello");
 assert.equal(await read(b,"notes/a/pl"),null);
 assert.equal((await read(b,"notes/index")).length,1);
 assert.equal((await read(b,"lights/0")).length,1);
 await publish(b,{...data,socialPosts:[]},2);
 assert.equal(await read(b,"lights/0"),null);
 assert.equal(await read(b,"notes/a/en"),null);
 assert.ok(await b.get(version));
 await assert.rejects(publish(b,data,1),/Stale/);
});
test("atomic conflict and failed write",async()=>{
 const b=fake();
 const results=await Promise.allSettled([publish(b,data,1),publish(b,data,2)]);
 assert.equal(results.filter(x=>x.status==="fulfilled").length,1);
 b.put=async()=>{throw Error("offline")};
 await assert.rejects(publish(b,{...data,socialPosts:[]},3),/offline/);
 assert.equal((await read(b,"notes/a/fr")).body,"bonjour");
});