import {readFileSync} from "node:fs";
// Optionally exercise real JPEGs exported by the Studio browser renderer.
const cardDir=process.env.CARD_TEST_DIR;
if(!cardDir)throw Error("CARD_TEST_DIR required");
import {release} from "../../scripts/seo-approved.mjs";
import {delivery} from "./delivery.mjs";
import gateway from "../../scripts/domain-publications.mjs";
import assert from "node:assert/strict";
import {workspace} from "./workspace.mjs";
import {sha256} from "./crypto.mjs";
const data=new Map(),store={read:k=>structuredClone(data.get(k)),write(k,value,e){assert.equal(data.get(k)?.etag??null,e);data.set(k,{value:structuredClone(value),etag:crypto.randomUUID()})}};
const owner={},base="https://test.invalid";
const w=workspace({domainEnabled:true,cardsEnabled:!!cardDir,base,sessionKey:"test",admin:async()=>true,store,esc:s=>s,go:()=>true});
const api=(n,a)=>w.v2("editorial_"+n,a,["editorial:read","sandbox:draft"]);
async function prepare(lang,revision,id){
 const {proposalId,contentSha256}=await api("prepare",{lang,...(id?{id}:{}),revision,changes:{title:"Title "+lang,body:"<h2>Section "+lang+"</h2>"}});
 return api("commit",{proposalId,contentSha256});
}
const {id}=await prepare("fr",0);
const url=new URL(base+"/studio?id="+id);
const act=(action,revision)=>{
 const fields={action,revision:String(revision),csrf:sha256("studio:test")};
 if(cardDir&&["publish","release"].includes(action)){
   const form=new FormData();
   for(const [k,v] of Object.entries(fields))form.set(k,v);
   for(const [i,l] of ["fr","en","pl","es"].entries())form.set("card_"+l,new Blob([readFileSync(cardDir+"/card"+i+".jpg")],{type:"image/jpeg"}),l+".jpg");
   return w.route(new Request(url,{method:"POST",headers:{origin:base},body:form}),url);
 }
 const body=new URLSearchParams(fields);
 return w.route(new Request(url,{method:"POST",headers:{origin:base,"content-length":String(body.toString().length)},body}),url);
};
const env={SEO_RELEASE:release,SITE:{fetch:async url=>url.endsWith("/release.json")?Response.json({commit:release}):new Response(null,{status:404})},DOMAIN_APPROVED:"yes",VAULT:{fetch:()=>Response.json({ready:true})},PUBLISHER:{fetch:path=>delivery(new Request(path),owner,store)}};
const get=(p,method="GET")=>gateway.fetch(new Request("https://patrickroziel.com"+p,{method}),env);
const idx="/api/publications/fr/index";
const feed=async(section,page=0,lang="fr")=>(await get("/api/publications/"+lang+"/feed/"+section+"/"+page)).json();
await act("approveFr",1);
for(const [i,l] of ["en","pl","es"].entries())await prepare(l,i+2,id);
await w.call("sandbox_cover",{id,revision:5,data:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="},["sandbox:draft"]);
env.OWNER_RELEASES=owner.OWNER_RELEASES=env.PUBLICATIONS_ENABLED="yes";
await act("publish",6);
assert.equal((await feed("notes")).total,0);
await assert.rejects(act("release",7),/forbidden/);
url.href=(await api("verify",{id})).reviewDomainCards;
await act("release",7);
assert.equal((await feed("notes")).total,1);
for(const l of ["fr","en","pl","es"]){
 const [row]=(await feed("notes",0,l)).items;
 assert.ok(row.ownerReleased);
 for(const p of [row.path,row.card,row.cover])assert.equal((await get(p)).status,200,p);
}
await assert.rejects(act("publish",8),/public_revision/);
await act("withdraw",8);
assert.equal((await feed("notes")).total,0);
