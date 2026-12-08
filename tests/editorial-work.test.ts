import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { englishPortfolio } from "../src/lib/editions/content";
import type { PortfolioData } from "../src/lib/types";
import { WorkEditorialService } from "../src/lib/server/editorial/work-service";
import type { Principal } from "../src/lib/server/editorial/config";
import type { EditorialStore,Versioned } from "../src/lib/server/editorial/service";

class MemoryStore implements EditorialStore {
  records=new Map<string,Versioned<unknown>>(); seq=0; failBackup=false;
  async read<T>(key:string):Promise<Versioned<T>|null>{return structuredClone(this.records.get(key)??null) as Versioned<T>|null;}
  async write(key:string,value:unknown,etag:string|null){
    if(this.failBackup&&key.startsWith("editorial-work-backup-"))throw Error("backup unavailable");
    if((this.records.get(key)?.etag??null)!==etag)throw Error("CAS conflict");
    this.records.set(key,{value:structuredClone(value),etag:String(++this.seq)});
  }
}
const owner:Principal={subject:"307225840",clientId:"owner",scopes:["editorial:read","editorial:write","editorial:publish","editorial:restore"]};
const target={kind:"experiences",id:"exp-1"} as const;
async function fixture(){
  const store=new MemoryStore();
  const data={profile:{title:{fr:"Monteur",en:"Editor"}},experiences:[{id:"exp-1",role:{fr:"Monteur",en:"Editor"},description:{fr:"<p>Texte complet.</p>",en:"<p>Short.</p>",pl:"Polski",es:"Español"},technologies:["Premiere Pro"],media:[{id:"m1",url:"https://media.patrickroziel.com/photo.jpg"}]},{id:"exp-2",role:"Other",description:"Unchanged"}],socialPosts:[{id:"notes",title:"keep"},{id:"scope",title:"keep"}],lightNotes:[{id:"lights"}],projects:[],skills:[]};
  await store.write("portfolio",{data,revision:1,writeSeq:1,editorialReceipts:{existing:"keep"}},null);
  return {store,data,service:new WorkEditorialService(store)};
}
async function prepare(service:WorkEditorialService,text="<p>Complete English text.</p>"){
  const before=await service.get(owner,target);
  return service.prepare(owner,{target,expectedVersion:before.version,changes:[{field:"description",locale:"en",text}]});
}
const args=(p:{planId:string;contentSha256:string})=>({planId:p.planId,contentSha256:p.contentSha256,requestId:randomUUID()});
test("Work English update preserves all other locales, media, identifiers and universes",async()=>{
  const {store,data,service}=await fixture();const plan=await prepare(service);
  const input=args(plan);const receipt=await service.commit(owner,input);
  assert.equal(receipt.storageVerified,true);
  const saved=(await store.read<{data:typeof data;revision:number;editorialReceipts:unknown}>("portfolio"))!.value;
  const expected=structuredClone(data);(expected.experiences[0].description as {en:string}).en="<p>Complete English text.</p>";
  assert.deepEqual(saved.data,expected);assert.deepEqual(saved.editorialReceipts,{existing:"keep"});
  assert.equal(saved.revision,2);assert.equal((await service.commit(owner,input)).replayed,true);
  const backup=(await store.read<{snapshot:{data:typeof data}}>("editorial-work-backup-"+receipt.backupId))!.value;
  assert.deepEqual(backup.snapshot.data,data);
});
test("Work detects conflicting plans, forbids unsafe fields and rejects active HTML",async()=>{
  const {service}=await fixture();const a=await prepare(service),b=await prepare(service,"Other");
  await service.commit(owner,args(a));await assert.rejects(service.commit(owner,args(b)),/modifié/);
  const v=(await service.get(owner,target)).version;
  await assert.rejects(service.prepare(owner,{target,expectedVersion:v,changes:[{field:"id",locale:"en",text:"different"}]}),/non éditable/);
  await assert.rejects(prepare(service,"<script>alert(1)</script>"));
});
test("Backup failure prevents mutation; restore preserves a later edit to another item",async()=>{
  const {store,service,data}=await fixture();const a=await prepare(service);store.failBackup=true;
  await assert.rejects(service.commit(owner,args(a)),/backup/);
  assert.deepEqual((await store.read<{data:typeof data}>("portfolio"))!.value.data,data);
  store.failBackup=false;const receipt=await service.commit(owner,args(a));
  const live=(await store.read<{data:typeof data;revision:number}>("portfolio"))!;
  live.value.data.experiences[1].role="Later";await store.write("portfolio",live.value,live.etag);
  const restore=await service.prepareRestore(owner,{backupId:receipt.backupId,expectedVersion:receipt.version});
  await service.commit(owner,args(restore));
  const restored=(await store.read<{data:typeof data}>("portfolio"))!.value.data;
  assert.deepEqual(restored.experiences[0],data.experiences[0]);assert.equal(restored.experiences[1].role,"Later");
  assert.deepEqual(restored.socialPosts,data.socialPosts);
});
test("Read-only principal cannot prepare and absence of live R2 never falls back",async()=>{
  const {service}=await fixture();const v=(await service.get(owner,target)).version;
  await assert.rejects(service.prepare({...owner,scopes:["editorial:read"]},{target,expectedVersion:v,changes:[{field:"role",locale:"en",text:"New"}]}));
  const empty=new WorkEditorialService(new MemoryStore());await assert.rejects(empty.get(owner,target),/indisponible/);
});
test("Work public verification reports raw data separately from untested rendering",async()=>{
  const {service,store}=await fixture();const v=(await service.get(owner,target)).version;
  const result=await service.verify(owner,{target,expectedVersion:v},async()=>(await store.read<{data:unknown}>("portfolio"))!.value.data);
  assert.equal(result.storageVerified,true);assert.equal(result.publicVerified,true);assert.equal(result.verified,false);
});

test("Create a new skill with a stable ID and restore its previous absence",async()=>{
  const {store,service,data}=await fixture();const id=randomUUID();
  const plan=await service.prepareCreate(owner,{kind:"skills",id,changes:[{field:"name",locale:"fr",text:"Montage"},{field:"name",locale:"en",text:"Editing"},{field:"description",locale:"fr",text:"Description réelle"}],details:{level:80}});
  const input=args(plan);const receipt=await service.commit(owner,input);
  assert.equal(receipt.storageVerified,true);assert.equal((await service.get(owner,{kind:"skills",id})).item.id,id);
  await service.commit(owner,input);
  const live=(await store.read<{data:typeof data}>("portfolio"))!.value;
  assert.equal(live.data.skills.length,1);assert.deepEqual(live.data.experiences,data.experiences);
  const restore=await service.prepareRestore(owner,{backupId:receipt.backupId,expectedVersion:receipt.version});
  assert.equal((await service.commit(owner,args(restore))).storageVerified,true);
  assert.deepEqual((await store.read<{data:typeof data}>("portfolio"))!.value.data,data);
});
test("Work technical changes require explicit allowlisted fields and reject foreign media",async()=>{
  const {service}=await fixture();const before=await service.get(owner,target);
  await assert.rejects(service.prepare(owner,{target,expectedVersion:before.version,changes:[],details:{image:"https://evil.example/image.png"}}),/non éditable/);
  const id=randomUUID();await assert.rejects(service.prepareCreate(owner,{kind:"skills",id,changes:[{field:"name",locale:"fr",text:"Skill"}],details:{image:"https://evil.example/image.png"}}),/Importer/);
  await assert.rejects(service.prepareCreate(owner,{kind:"experiences",id,changes:[{field:"role",locale:"fr",text:"Monteur"}]}),/requis/);
});

test("Manual review is retained when French changes and marked outdated",async()=>{
  const {service}=await fixture();
  await service.commit(owner,args(await prepare(service)));
  const reviewed=await service.get(owner,target);
  assert.equal(reviewed.fields.description.states.en,"reviewed");
  const plan=await service.prepare(owner,{target,expectedVersion:reviewed.version,changes:[{field:"description",locale:"fr",text:"<p>Texte français actualisé.</p>"}]});
  await service.commit(owner,args(plan));
  const result=await service.get(owner,target);
  assert.equal(result.fields.description.states.en,"outdated");
  assert.equal(result.fields.description.translations.en,"<p>Complete English text.</p>");
});
test("Translation must retain French list and link structure",async()=>{
  const {service}=await fixture();
  const before=await service.get(owner,target);
  const french=await service.prepare(owner,{target,expectedVersion:before.version,changes:[{field:"description",locale:"fr",text:'<ul><li><a href="https://example.com">Texte</a></li></ul>'}]});
  await service.commit(owner,args(french));
  await assert.rejects(prepare(service,"<p>English</p>"),/Conserver/);
  const english=await prepare(service,'<ul><li><a href="https://example.com">English</a></li></ul>');
  assert.equal((await service.commit(owner,args(english))).storageVerified,true);
});
test("English Work projection preserves explicit translations and skill associations",()=>{
  const data={socialPosts:[],skills:[{id:"skill-1",name:{fr:"Montage vidéo",en:"Film editing"}},{id:"skill-2",name:{fr:"Premiere Pro",en:"Premiere Pro"}}],experiences:[{id:"e1",technologies:["Montage vidéo"]}],projects:[{id:"p1",tags:["Montage vidéo"]}]} as unknown as PortfolioData;
  const before=structuredClone(data);
  const projected=englishPortfolio(data,text=>text==="Montage vidéo"?"Video assembly":"Changed");
  assert.deepEqual(projected.skills[1].name,{en:"Premiere Pro"});
  assert.equal(projected.experiences[0].technologies?.[0],"Film editing");
  assert.equal(projected.projects[0].tags[0],"Film editing");
  assert.deepEqual(data,before);
});
