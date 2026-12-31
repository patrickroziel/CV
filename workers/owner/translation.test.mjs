import assert from "node:assert/strict";
import {workspace} from "./workspace.mjs";
import {sha256} from "./crypto.mjs";
const id=crypto.randomUUID(),hash="a".repeat(64),base="https://test.invalid";
const note={id:"n1",body:"Texte de note",sourceUrl:"https://example.org/ref"};
const fr={id,hash,revision:"frozen",lang:"fr",section:"notes",meta:{inlineMedia:[]},
 edition:{title:"Chapitre",subtitle:"Sous-titre",description:"<p>Corps [[NOTE:n1]]</p>",explanatoryNotes:[note]}};
const source={
 read(key,l){assert.equal(key,id);if(l!=="fr")throw Error("absent");return structuredClone(fr)},
 draft(key,l){return l==="fr"?source.read(key,l):{...structuredClone(fr),lang:l,templateOnly:true}}
};
const db=new Map();
const store={read:k=>structuredClone(db.get(k)),write(k,value,e){
 assert.equal(db.get(k)?.etag??null,e);db.set(k,{value:JSON.parse(JSON.stringify(value)),etag:crypto.randomUUID()});
}};
const w=workspace({base,sessionKey:"unit",store,source,admin:async()=>true,go:()=>true});
const scopes=["editorial:read","sandbox:draft"];
const api=(n,a)=>w.v2("editorial_"+n,a,scopes);
const act=(action,revision)=>{
 const url=new URL(base+"/studio?id="+id);
 return w.route(new Request(url,{method:"POST",headers:{origin:base},body:new URLSearchParams({action,revision,csrf:sha256("studio:unit")})}),url);
};
const changes={title:"Capítulo",subtitle:"Subtítulo",body:"<p>Cuerpo [[NOTE:n1]]</p>",explanatoryNotes:[{...note,body:"Nota traducida"}]};
const prepare=(revision,c=changes)=>api("prepare",{id,revision,lang:"es",changes:c});
const commit=({proposalId,contentSha256})=>api("commit",{proposalId,contentSha256});
await w.call("source_draft",{id,hash},scopes);
await assert.rejects(prepare(1),/approval_required/);
await act("approveFr",1);
await assert.rejects(api("get",{id,lang:"es"}),/absent/);
for(const [delta,error] of [[{subtitle:""},/translated_subtitle_required/],[{explanatoryNotes:[]},/translated_notes_required/],
 [{explanatoryNotes:[{...note,sourceUrl:"https://example.com"}]},/translated_notes_required/],[{body:"<p>Cuerpo</p>"},/structure_changed/]]){
 const proposal=await prepare(2,{...changes,...delta});
 await assert.rejects(commit(proposal),error);
}
const p=await prepare(2);
const result=await commit(p);
assert.deepEqual(result.translationsRequired,["en","pl"]);
await assert.rejects(commit(p),/conflict/);
const check=async()=>{
 const x=await api("get",{id,lang:"es"});
 assert.equal(x.fromSource,false);assert.equal(x.subtitle,changes.subtitle);
 const {html,stats}=await w.call("source_preview",{id,lang:"es",draft:true},scopes);
 assert.equal(stats.unresolved,0);assert.match(html,/Nota traducida/);
 assert.doesNotMatch(html,/Texte de note|Sous-titre/);
 assert.equal((await api("get",{id,lang:"fr"})).body,fr.edition.description);
};
await check();
await commit(await prepare(3,{title:"Otro"}));
await commit(await api("prepare_restore",{id,revision:4}));
await check();
assert.equal((await api("get",{id,lang:"es"})).title,changes.title);
await assert.rejects(act("publish",5),/rich_preview_required/);
assert.equal((await api("verify",{id})).publishedRevision,null);
console.log("Missing ES, translated notes, structure, restore, conflict and private lock OK");

const verified=await api("verify",{id});
assert.equal(verified.historical.previews.es.notes,1);
assert.equal(verified.historical.fourReady,false);
await act("approveFr",5);
let revision=6;
for(const [lang,title,subtitle,body,footnote] of [["en","Chapter","Subtitle","Text","Note"],["pl","Rozdział","Podtytuł","Treść","Przypis"],["es","Capítulo","Subtítulo","Cuerpo","Nota"]]){
 const result=await commit(await api("prepare",{id,revision,lang,changes:{title,subtitle,body:"<p>"+body+" [[NOTE:n1]]</p>",explanatoryNotes:[{...note,body:footnote}]}}));
 revision=result.revision;
}
const all=await api("verify",{id});
assert.equal(all.historical.fourReady,true);
assert.equal(all.historical.publicationLocked,true);
assert.deepEqual(Object.keys(all.historical.previews),["fr","en","pl","es"]);
console.log("Four private previews after fresh French approval OK");
assert.equal(new URL(all.privatePreviews.es).searchParams.get("revision"),String(revision));
const stale=new URL(verified.privatePreviews.es);
await assert.rejects(w.route(new Request(stale),stale),/conflict/);
console.log("Stale translated preview refused");
