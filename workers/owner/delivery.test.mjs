import {delivery} from "./delivery.mjs";
import gateway from "../../scripts/domain-publications.mjs";
import assert from "node:assert/strict";
import {workspace} from "./workspace.mjs";
import {sha256} from "./crypto.mjs";
const data=new Map(),store={read:k=>structuredClone(data.get(k)),write(k,value,e){assert.equal(data.get(k)?.etag??null,e);data.set(k,{value:structuredClone(value),etag:crypto.randomUUID()})}};
const owner={},base="https://test.invalid";
const w=workspace({base,sessionKey:"test",admin:async()=>true,store,esc:s=>s,go:()=>true});
const api=(n,a)=>w.v2("editorial_"+n,a,["editorial:read","sandbox:draft"]);
async function prepare(lang,revision,id){
 const {proposalId,contentSha256}=await api("prepare",{lang,...(id?{id}:{}),revision,changes:{title:"Title "+lang,body:"<h2>Section "+lang+"</h2>"}});
 return api("commit",{proposalId,contentSha256});
}
const {id}=await prepare("fr",0);
const url=new URL(base+"/studio?id="+id);
const act=(action,revision)=>{
 const body=new URLSearchParams({action,revision:String(revision),csrf:sha256("studio:test")});
 return w.route(new Request(url,{method:"POST",headers:{origin:base,"content-length":String(body.toString().length)},body}),url);
};
const env={DOMAIN_APPROVED:"yes",VAULT:{fetch:()=>Response.json({ready:true})},PUBLISHER:{fetch:path=>delivery(new Request(path),owner,store)}};
const get=(p,method="GET")=>gateway.fetch(new Request("https://patrickroziel.com"+p,{method}),env);
const idx="/api/publications/fr/index";
assert.equal((await get(idx)).status,404);
env.PUBLICATIONS_ENABLED="yes";
assert.equal((await get(idx)).status,404);
owner.DOMAIN_PUBLICATIONS=id;
assert.equal((await (await get(idx)).json()).entries.length,0);
await act("approveFr",1);
for(const [i,l] of ["en","pl","es"].entries())await prepare(l,i+2,id);
await w.call("sandbox_cover",{id,revision:5,data:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="},["sandbox:draft"]);
await act("publish",6);
let row;
for(const l of ["en","pl","es","fr"]){
 const index=await (await get("/api/publications/"+l+"/index")).json();
 row=index.entries[0];assert.equal(index.lights.length,1);
 assert.ok((await (await get(row.page)).json()).html.includes("Section "+l));
 assert.equal((await get(row.cover)).status,200);
}
assert.equal((await get(idx,"POST")).status,405);
await act("revokeCover",7);
assert.equal((await get(row.cover)).status,404);
assert.equal((await get(row.page)).status,404);
assert.equal((await (await get(idx)).json()).lights.length,0);
await act("withdraw",8);
assert.equal((await (await get(idx)).json()).entries.length,0);
env.VAULT.fetch=()=>Response.json({ready:false});
assert.equal((await get(idx)).status,503);
console.log("Domain bridge 4 languages, draft exclusion, index, cover, withdrawal, vault OK");
