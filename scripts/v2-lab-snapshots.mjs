// Synthetic data only. No account credentials or access to the owner's store.
import {workspace} from "../workers/owner/workspace.mjs";
import {sha256} from "../workers/owner/crypto.mjs";
import {writeFileSync} from "node:fs";
import assert from "node:assert/strict";
const data=new Map(),base="https://fixture.invalid";
const store={read:k=>structuredClone(data.get(k)),write(k,value,e){assert.equal(data.get(k)?.etag??null,e);data.set(k,{value:structuredClone(value),etag:crypto.randomUUID()})}};
const w=workspace({base,sessionKey:"fixture",admin:async()=>true,store,esc:s=>s,go:()=>true});
const api=(n,a)=>w.v2("editorial_"+n,a,["editorial:read","sandbox:draft"]);
const act=async(id,action,revision)=>{
 const url=new URL(base+"/studio?id="+id);
 const body=new URLSearchParams({action,revision:String(revision),csrf:sha256("studio:fixture")});
 await w.route(new Request(url,{method:"POST",headers:{origin:base,"content-length":String(body.toString().length)},body}),url);
};
const copy={fr:["Essai de lecture","Cette page vérifie la navigation.","Note de test."],en:["Reading test","This page checks navigation.","Test note."],pl:["Test czytania","Ta strona sprawdza nawigację.","Przypis testowy."],es:["Prueba de lectura","Esta página comprueba la navegación.","Nota de prueba."]};
let first;
for(let i=1;i<=27;i++){
 let id,revision=0;
 const section=i===27?"lights":i===26?"scope":"notes";
 for(const [lang,[title,text,note]] of Object.entries(copy)){
   const changes={title:title+" "+i,slug:"v2-test-"+lang+"-"+i,body:"<p>"+text+" [[NOTE:test]]</p>",explanatoryNotes:[{id:"test",body:note}]};
   const {proposalId,contentSha256}=await api("prepare",{lang,section,...(id?{id}:{}),revision,changes});
   const result=await api("commit",{proposalId,contentSha256});
   id=result.id;revision=result.revision;
   if(lang==="fr")await act(id,"approveFr",revision++);
 }
 if(i===1){
   first=id;
   await w.call("sandbox_cover",{id,revision:revision++,data:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="},["sandbox:draft"]);
 }
 await act(id,"publish",revision);
}
function save(n){
 const docs=Object.fromEntries(Object.entries(data.get("studio-active").value.docs).map(([id,d])=>[id,{published:d.published,revoked:d.revoked}]));
 const files={};
 for(const d of Object.values(docs)){
   const p=d.published;
   if(!p)continue;
   for(const page of Object.values(p.pages))files[page.ref]=data.get(page.ref).value;
   if(p.cover)files[p.cover]=data.get(p.cover).value;
 }
 writeFileSync(process.argv[2]+"/"+n+".json",JSON.stringify({docs,files}));
}
save(1);
await act(first,"revokeCover",7);
save(2);
await act(first,"withdraw",8);
save(3);
