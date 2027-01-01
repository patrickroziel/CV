import {readFileSync} from "node:fs";
import {workspace} from "./workspace.mjs";
import {delivery} from "./delivery.mjs";
import {sha256} from "./crypto.mjs";
import {progress} from "./conversation.mjs";
import assert from "node:assert/strict";
const data=new Map(),store={read:k=>structuredClone(data.get(k)),write(k,value,e){assert.equal(data.get(k)?.etag??null,e);data.set(k,{value:structuredClone(value),etag:crypto.randomUUID()})}};
const w=workspace({domainEnabled:true,cardsEnabled:true,base:"https://test.invalid",sessionKey:"test",store,esc:s=>s});
const scopes=["editorial:read","sandbox:draft","editorial:publish"];
const p={subject:"307225840",clientId:"test",grantId:"grant",scopes};
const call=(name,args,user=p)=>w.v2("editorial_"+name,args,user.scopes,user);
let id,revision=0;
async function save(lang){
 const {proposalId,contentSha256}=await call("prepare",{lang,...(id?{id}:{}),revision,changes:{title:"Title "+lang,body:"<h2>Section "+lang+"</h2><p>First "+lang+"</p><p>Last "+lang+"</p>"}});
 ({id,revision}=await call("commit",{proposalId,contentSha256}));
}
async function confirm(action,cards){
 const cmd={id,revision,action};
 const args=cards?{...cmd,cards}:cmd;
 await assert.rejects(call("request_decision",args,{...p,scopes:scopes.slice(0,2)}));
 const {ticket,confirmation}=await call("request_decision",args);
 const consent={...cmd,ticket,confirmation};
 await assert.rejects(call("confirm_decision",consent,{...p,grantId:"another"}));
 await assert.rejects(call("confirm_decision",{...consent,confirmation:"ok"}));
 const result=await call("confirm_decision",consent);
 assert.equal(result.revision,revision+1);
 revision=result.revision;
 await assert.rejects(call("confirm_decision",consent));
}
await save("fr");
await confirm("approveFr");
for(const l of ["en","pl","es"])await save(l);
const cardDir=process.env.CARD_TEST_DIR;
if(!cardDir)throw Error("CARD_TEST_DIR required");
const file=readFileSync(cardDir+"/card0.jpg");
const {assetId}=await call("prepare_upload",{id,revision,purpose:"inline",size:file.length,contentType:"image/jpeg",sha256:sha256(file)});
await call("import_file",{assetId,part:0,data:file.toString("base64")});
const {url}=await call("complete_upload",{assetId});
const read=()=>delivery(new Request(url.replace("patrickroziel.com","publication.internal")),{OWNER_RELEASES:"yes"},store);
assert.equal((await read()).status,404);
const {proposalId,contentSha256}=await call("place_media",{id,revision,operation:"add",item:{type:"image",url,id:"poem"},mediaId:"poem",position:{type:"paragraph",index:1,side:"after"}});
({revision}=await call("commit",{proposalId,contentSha256}));
assert.equal((await call("resume",{id})).stage,"approval");
await confirm("approveFr");
assert.equal((await call("resume",{id})).stage,"ready");
const cards={};
for(const [i,lang] of ["fr","en","pl","es"].entries()){
 const jpeg=readFileSync(cardDir+"/card"+i+".jpg").toString("base64");
 cards[lang]=(await call("stage_card",{id,revision,lang,jpeg})).token;
}
await assert.rejects(call("request_decision",{id,revision,action:"release",cards:{...cards,es:cards.fr}}));
await confirm("release",cards);
const d=data.get("studio-active").value.docs[id];
assert.equal(progress(d),"published");
assert.ok(d.previous&&d.published.domain);
for(const v of Object.values(d.published.pages))assert.ok(data.get(v.ref).value.readerBody.includes("</p>[[MEDIA:poem]]<p>"));
assert.equal((await read()).status,200);
d.published=null;
assert.equal((await read()).status,404);
console.log("Owner consent, grant binding, stale revision, 4-language media, release, withdrawal OK");
