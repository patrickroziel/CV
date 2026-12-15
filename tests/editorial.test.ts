import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { EditorialService, type EditorialStore, type Versioned } from "../src/lib/server/editorial/service";
import { EditorialOAuth } from "../src/lib/server/editorial/oauth";
import { buildPost, contentHash, prepareSchema, stableJson, validateRichText, versionOf } from "../src/lib/server/editorial/model";
import { linkCardHtml } from "../src/lib/server/editorial/link-card";
import { seal, unseal, sha256 } from "../src/lib/server/editorial/crypto";
import { assertEnabled, resourceUrl, type Principal } from "../src/lib/server/editorial/config";
import { concealHiddenPost } from "../src/lib/post-publication";
import { inlineMediaForLocale, normalizeInlinePostMedia } from "../src/lib/post-inline-media";
import type { StoredContent } from "../src/lib/server/portfolio-db";
import type { PortfolioData, SocialPost } from "../src/lib/types";

class MemoryStore implements EditorialStore {
  records=new Map<string,Versioned<unknown>>(); seq=0;
  failBackup=false;failRead=false; loseResponse=false;
  async read<T>(key:string):Promise<Versioned<T>|null>{if(this.failRead)throw new Error("storage unavailable");return structuredClone(this.records.get(key)??null) as Versioned<T>|null;}
  async write(key:string,value:unknown,etag:string|null){
    if(this.failBackup&&key.startsWith("editorial-backup-"))throw new Error("backup unavailable");
    if((this.records.get(key)?.etag??null)!==etag)throw new Error("CAS conflict");
    this.records.set(key,{value:structuredClone(value),etag:String(++this.seq)});
    if(this.loseResponse&&key==="portfolio"){this.loseResponse=false;throw new Error("response lost");}
  }
}
const chapterId="bd82da90-a940-4a0b-ae6e-9203b124b6fd";
const videoId="media_56da7c4b9730468f98aea2803bc76bff";
const owner:Principal={subject:"307225840",clientId:"test-owner",scopes:["editorial:read","editorial:write","editorial:publish","editorial:media","editorial:restore","offline_access"]};
test("Editorial pin replacement persists atomically and reports quotas",async()=>{
  const {service}=await fixture();
  const first=(await service.current()).value.data.socialPosts[0];
  const second=(await service.current()).value.data.socialPosts[1];
  await service.setPin(owner,{id:first.id,expectedVersion:versionOf(first),pinned:true});
  await service.setPin(owner,{id:second.id,expectedVersion:versionOf(second),pinned:true});
  const third={...first,id:randomUUID(),title:{fr:"Troisième"},pinned:false};
  const current=await service.current();
  await (service as unknown as {store:EditorialStore}).store.write("portfolio",{...current.value,revision:current.value.revision+1,data:{...current.value.data,socialPosts:[...current.value.data.socialPosts,third]}},current.etag);
  await assert.rejects(service.setPin(owner,{id:third.id,expectedVersion:versionOf(third),pinned:true}),/Deux publications/);
  const replacement=await service.setPin(owner,{id:third.id,expectedVersion:versionOf(third),pinned:true,replaceId:first.id});
  assert.equal(replacement.storageVerified,true);
  assert.equal(replacement.quota,2);
  const pins=await service.listPins(owner);
  assert.equal(pins.groups.find(g=>g.category==="notes:Livre")?.count,2);
  assert.equal(pins.groups.find(g=>g.category==="notes:Fictions")?.count,0);
  assert.equal(pins.groups.find(g=>g.category==="scope:music-videos")?.available,2);
  assert.equal((await service.current()).value.data.socialPosts.find(p=>p.id===first.id)?.pinned,false);
});
const chapter:SocialPost={id:chapterId,universe:"notes",title:{fr:"Chapitre 1",en:"Chapter 1"},subtitle:{fr:"Avec quoi commence-t-on dans la vie ?"},description:{fr:`<h2 class="air-part-title">Introduction</h2><div data-rich-lh="1.25" class="rich-lh" style="line-height: 1.25"><p>Texte de test.</p><p>[[MEDIA:${videoId}]]</p></div>`,en:"<p>Existing translation.</p>"},date:"2026-11-26",category:"Livre",chapterOrder:4,visible:true,tags:[],order:-23,fileUrl:null,fileKind:null,fileName:null,youtubeUrl:null,bookCoverUrl:"https://media.patrickroziel.com/cover.jpg",coverSource:"cloudflare",inlineMedia:[{id:videoId,type:"youtube",url:"https://www.youtube.com/watch?v=gh-RkAtwFjA"}]};
const updated=`<h2 class="air-part-title">Introduction</h2><p>Texte validé, mot pour mot : « Été — être ». <strong>Gras</strong> et <em>italique</em>.</p><p>Deuxième paragraphe.</p><p>[[MEDIA:${videoId}]]</p>`;
async function fixture(){
  const store=new MemoryStore();
  const unrelated={...structuredClone(chapter),id:"9d12fb22-87af-4410-b208-aa087159ed13",title:"Article distinct",subtitle:"Autre",description:"<p>Un autre texte.</p>"};
  const data={socialPosts:[structuredClone(chapter),unrelated],profile:{name:"unchanged"},projects:[{id:"work-preserve"}],lightNotes:[{id:"light-preserve"}],version:39} as unknown as PortfolioData;
  await store.write("portfolio",{revision:10,writeSeq:5,savedAt:1,data} satisfies StoredContent,null);
  return {store,service:new EditorialService(store),data};
}
async function planUpdate(service:EditorialService){return service.prepare(owner,{operation:"update",id:chapterId,expectedVersion:versionOf(chapter),changes:{description:{fr:updated}}});}

test("chapter update preserves UUID, URL fields, cover, Alicia Keys, translations and all unrelated data",async()=>{
  const {store,service,data}=await fixture();
  await store.write("reactions",{likes:[{postId:chapterId}],comments:[{postId:chapterId,body:"keep"}]},null);
  const reactions=await store.read("reactions");
  const plan=await planUpdate(service); const receipt=await service.commit(owner,{planId:plan.planId,contentSha256:plan.contentSha256,requestId:randomUUID()});
  const result=(await service.current()).value;
  const after=result.data.socialPosts[0];
  assert.equal(receipt.storageVerified,true);assert.equal(after.id,chapter.id);assert.equal(after.bookCoverUrl,chapter.bookCoverUrl);
  assert.deepEqual(after.inlineMedia,chapter.inlineMedia);assert.equal((after.description as {fr:string}).fr,updated);assert.equal((after.description as {en:string}).en,"<p>Existing translation.</p>");
  const {socialPosts:_,...other}=data;const {socialPosts:__,...nextOther}=result.data;assert.deepEqual(nextOther,other);assert.deepEqual(result.data.socialPosts[1],data.socialPosts[1]);assert.deepEqual(await store.read("reactions"),reactions);
  const backup=(await store.read<{snapshot:StoredContent}>(`editorial-backup-${receipt.backupId}`))!.value;assert.deepEqual(backup.snapshot.data,data);
});
test("lost response is safely retried with the same request ID",async()=>{
  const {store,service}=await fixture();const plan=await planUpdate(service);const args={planId:plan.planId,contentSha256:plan.contentSha256,requestId:randomUUID()};
  store.loseResponse=true;await assert.rejects(service.commit(owner,args),/response lost/);
  const receipt=await service.commit(owner,args);assert.equal(receipt.replayed,true);assert.equal((await service.current()).value.revision,11);
  await assert.rejects(service.commit(owner,{...args,contentSha256:"0".repeat(64)}),/requestId/);
});
test("stale plans and concurrent edits cannot overwrite each other",async()=>{
  const {service}=await fixture();const first=await planUpdate(service);const second=await planUpdate(service);
  await service.commit(owner,{planId:first.planId,contentSha256:first.contentSha256,requestId:randomUUID()});
  await assert.rejects(service.commit(owner,{planId:second.planId,contentSha256:second.contentSha256,requestId:randomUUID()}),/modifiée/);
});
test("atomic CAS permits at most one concurrent commit",async()=>{
  const {service}=await fixture();const a=await planUpdate(service),b=await planUpdate(service);
  const results=await Promise.allSettled([a,b].map((p)=>service.commit(owner,{planId:p.planId,contentSha256:p.contentSha256,requestId:randomUUID()})));
  assert.equal(results.filter((r)=>r.status==="fulfilled").length,1);assert.equal((await service.current()).value.revision,11);
});
test("backup failure and storage read failure prevent any live write",async()=>{
  const {store,service}=await fixture();const plan=await planUpdate(service);store.failBackup=true;
  await assert.rejects(service.commit(owner,{planId:plan.planId,contentSha256:plan.contentSha256,requestId:randomUUID()}),/backup/);
  assert.equal((await service.current()).value.revision,10);store.failRead=true;await assert.rejects(planUpdate(service),/storage/);
});
test("a missing live R2 document never writes from a fallback snapshot",async()=>{
  const store=new MemoryStore();const service=new EditorialService(store);await assert.rejects(planUpdate(service),/snapshot/);assert.equal(store.records.size,0);
});
test("create refuses existing IDs, normalized duplicate titles and missing update targets",async()=>{
  const {service}=await fixture();
  await assert.rejects(service.prepare(owner,{operation:"create",id:chapterId,section:"notes",changes:{title:"Chapitre 1",description:"<p>Test</p>"}}),/existante/);
  await assert.rejects(service.prepare(owner,{operation:"create",id:randomUUID(),section:"notes",changes:{title:"CHAPITRE 1",subtitle:"Avec quoi commence-t-on dans la vie ?",description:"<p>Test</p>"}}),/déjà présente/);
  await assert.rejects(service.prepare(owner,{operation:"update",id:randomUUID(),expectedVersion:"0".repeat(64),changes:{title:"Missing"}}),/introuvable/);
});
test("new articles default to draft; stable UUID prevents duplicate creation retries",async()=>{
  const {service}=await fixture();const id=randomUUID();const input={operation:"create" as const,id,section:"scope" as const,changes:{title:"Titre distinct",subtitle:"Une série",articleSubtitle:"Sous-titre",episode:"2",description:"<p>Corps validé.</p>",category:"Droits" as const}};
  const plan=await service.prepare(owner,input);assert.equal(plan.status,"draft");
  const args={planId:plan.planId,contentSha256:plan.contentSha256,requestId:randomUUID()};await service.commit(owner,args);await service.commit(owner,args);
  assert.equal((await service.current()).value.data.socialPosts.filter((p)=>p.id===id).length,1);
  await assert.rejects(service.prepare(owner,input),/existante/);
});
test("cover, Alicia Keys and existing markers cannot be dropped by a body update",async()=>{
  const {service}=await fixture();await assert.rejects(service.prepare(owner,{operation:"update",id:chapterId,expectedVersion:versionOf(chapter),changes:{description:"<p>No marker.</p>"}}),/marqueur/);
  await assert.rejects(service.prepare(owner,{operation:"update",id:chapterId,expectedVersion:versionOf(chapter),changes:{inlineMedia:[]}}),/média existant/);
});
test("body hash mismatch, another client and read-only scopes cannot commit",async()=>{
  const {service}=await fixture();const plan=await planUpdate(service);const args={planId:plan.planId,contentSha256:plan.contentSha256,requestId:randomUUID()};
  await assert.rejects(service.commit(owner,{...args,contentSha256:"0".repeat(64)}),/empreinte/);
  await assert.rejects(service.commit({...owner,clientId:"other"},args),/autre connexion/);
  await assert.rejects(service.prepare({...owner,scopes:["editorial:read","editorial:write"]},{operation:"update",id:chapterId,expectedVersion:versionOf(chapter),changes:{title:"Nouveau titre"}}),/editorial:publish/);
});
test("WIP conceals all private text and media without deleting stored content",async()=>{
  const {service}=await fixture();const plan=await service.prepare(owner,{operation:"update",id:chapterId,expectedVersion:versionOf(chapter),status:"wip",changes:{}});
  await service.commit(owner,{planId:plan.planId,contentSha256:plan.contentSha256,requestId:randomUUID()});const post=(await service.current()).value.data.socialPosts[0];const publicPost=concealHiddenPost(post);
  assert.equal(post.visible,true);assert.equal(post.contentHidden,true);assert.equal(contentHash(post),contentHash(chapter));assert.deepEqual(publicPost.description,{});assert.deepEqual(publicPost.inlineMedia,[]);assert.equal(publicPost.bookCoverUrl,chapter.bookCoverUrl);
});
test("targeted restore leaves later edits to other publications intact and is itself backed up",async()=>{
  const {service,store}=await fixture();const plan=await planUpdate(service);const receipt=await service.commit(owner,{planId:plan.planId,contentSha256:plan.contentSha256,requestId:randomUUID()});
  const current=await service.current();current.value.data.socialPosts[1].tags=["later edit"];
  await store.write("portfolio",{...current.value,revision:12},current.etag);
  const restore=await service.prepareRestore(owner,{backupId:receipt.backupId,expectedVersion:receipt.version});
  await service.commit(owner,{planId:restore.planId,contentSha256:restore.contentSha256,requestId:randomUUID()});const result=(await service.current()).value;
  assert.deepEqual(result.data.socialPosts[0],chapter);assert.deepEqual(result.data.socialPosts[1].tags,["later edit"]);assert.equal(result.revision,13);
});
test("field-scoped restore recovers a cover without reverting validated text or media",async()=>{
  const {service}=await fixture();
  const changed=await service.prepare(owner,{operation:"update",id:chapterId,expectedVersion:versionOf(chapter),changes:{bookCoverUrl:"https://media.patrickroziel.com/new-cover.png",coverSource:"cloudflare"}});
  const receipt=await service.commit(owner,{planId:changed.planId,contentSha256:changed.contentSha256,requestId:randomUUID()});
  const current=(await service.current()).value.data.socialPosts[0];
  const restore=await service.prepareRestore(owner,{backupId:receipt.backupId,expectedVersion:receipt.version,fields:["bookCoverUrl","bookCoverName","coverSource"]});
  await service.commit(owner,{planId:restore.planId,contentSha256:restore.contentSha256,requestId:randomUUID()});
  const result=(await service.current()).value.data.socialPosts[0];
  assert.equal(result.bookCoverUrl,chapter.bookCoverUrl);
  assert.equal(result.description && typeof result.description==="object" ? result.description.fr : "",chapter.description && typeof chapter.description==="object" ? chapter.description.fr : "");
  assert.deepEqual(result.inlineMedia,chapter.inlineMedia);
});
test("rich formatting and exact original HTML bytes are preserved; active markup is rejected",()=>{
  validateRichText(updated);validateRichText((chapter.description as {fr:string}).fr);
  for(const html of ['<p onclick="alert(1)">Texte</p>','<script>alert(1)</script><p>Texte</p>','<iframe src="https://evil.example"></iframe>','<p style="font-family: Comic Sans">Texte</p>','<a href="javascript:alert(1)">Texte</a>','<svg><g onload="alert(1)"></g></svg>'])assert.throws(()=>validateRichText(html));
  assert.throws(()=>prepareSchema.parse({operation:"update",id:chapterId,changes:{id:randomUUID()}}));
});
test("a public imported image can be added with its credit while the existing media stays",async()=>{
  const {service}=await fixture();
  const imageUrl="https://media.patrickroziel.com/patrick-roziel/social/editorial/graphique.png";
  const description=updated.replace(`[[MEDIA:${videoId}]]`,`[[MEDIA:${videoId}]]</p><p>[[MEDIA:media_imported01]]`);
  const plan=await service.prepare(owner,{operation:"update",id:chapterId,expectedVersion:versionOf(chapter),changes:{description:{fr:description},inlineMedia:[...chapter.inlineMedia??[],{id:"media_imported01",type:"image",url:imageUrl,alt:"Graphique",caption:"Lecture",credit:"Patrick Roziel",license:"Tous droits réservés"}]}});
  assert.equal(plan.mediaPreserved,true);
  assert.equal((plan.changedFields as string[]).includes("inlineMedia"),true);
  await assert.rejects(service.prepare(owner,{operation:"update",id:chapterId,expectedVersion:versionOf(chapter),changes:{description:{fr:description},inlineMedia:[...chapter.inlineMedia??[],{id:"media_imported01",type:"image",url:"https://images.example/photo.jpg"}]}}),/editorial_import_url/);
});
test("image credits survive the public media normalizer",()=>{
  const media=normalizeInlinePostMedia([{id:"media_imported01",type:"image",url:"https://media.patrickroziel.com/patrick-roziel/social/editorial/graphique.png",alt:"Graphique",caption:"Lecture",credit:"Patrick Roziel",license:"Tous droits réservés"}]);
  assert.equal(media[0]?.type,"image");
  if(media[0]?.type==="image"){assert.equal(media[0].alt,"Graphique");assert.equal(media[0].credit,"Patrick Roziel");assert.equal(media[0].license,"Tous droits réservés");}
});
test("several link cards can be prepared in an existing article without a duplicate",async()=>{
  const {service}=await fixture();
  const external=linkCardHtml({url:"https://example.com/article",host:"example.com",title:"Source",description:"Résumé",image:"https://media.patrickroziel.com/patrick-roziel/social/editorial/preview.png"});
  const ghost=linkCardHtml({url:"https://patrickroziel.com/g/page-interne",host:"Patrick Roziel",title:"Page interne",description:"Extrait",ghost:true});
  const description=updated.replace(`[[MEDIA:${videoId}]]`,`[[MEDIA:${videoId}]]</p>${external}${ghost}<p>`);
  validateRichText(description);
  const plan=await service.prepare(owner,{operation:"update",id:chapterId,expectedVersion:versionOf(chapter),changes:{description:{fr:description}}});
  assert.equal(plan.mediaPreserved,true);
  assert.ok((plan.changedFields as string[]).includes("description"));
});
test("a frame can be removed or replaced only when its identifier is explicit",async()=>{
  const {data}=await fixture();
  const base={operation:"update" as const,id:chapterId,expectedVersion:versionOf(chapter)};
  const withoutMarker=updated.replace(`<p>[[MEDIA:${videoId}]]</p>`,"");
  assert.throws(()=>buildPost(data,{...base,changes:{description:{fr:withoutMarker},inlineMedia:[]}}),/removeInlineMedia/);
  const removed=buildPost(data,{...base,removeInlineMedia:[videoId],changes:{}});
  assert.deepEqual(removed.after.inlineMedia,[]);
  assert.equal(removed.after.bookCoverUrl,chapter.bookCoverUrl);
  assert.equal("removeInlineMedia" in removed.after,false);
  assert.match(JSON.stringify(removed.after.description),/Texte de test/);
  assert.doesNotMatch(JSON.stringify(removed.after.description),new RegExp(videoId));
  const image={id:videoId,type:"image" as const,url:"https://media.patrickroziel.com/patrick-roziel/social/editorial/graphique.png",alt:"Infographie"};
  assert.throws(()=>buildPost(data,{...base,changes:{inlineMedia:[image]}}),/replaceInlineMedia/);
  const replaced=buildPost(data,{...base,replaceInlineMedia:[{id:videoId,type:"image",url:"https://media.patrickroziel.com/patrick-roziel/social/editorial/graphique.png",alt:"Infographie",caption:null,credit:null,license:null,title:null,body:null}],changes:{}});
  assert.equal(replaced.after.inlineMedia?.[0]?.type,"image");
  assert.match(JSON.stringify(replaced.after.description),/\[\[MEDIA:/);
  assert.equal(replaced.after.bookCoverUrl,chapter.bookCoverUrl);
  const headed={...structuredClone(chapter),description:{fr:`<h2>Quand pleurer devient une faute professionnelle</h2><p>Texte.</p><p>[[MEDIA:${videoId}]]</p>`,en:"<p>Existing translation.</p>"}};
  const kept=buildPost({...data,socialPosts:[headed]},{...base,expectedVersion:versionOf(headed),removeInlineMedia:[videoId],changes:{}});
  assert.match(JSON.stringify(kept.after.description),/Quand pleurer devient une faute professionnelle/);
  assert.doesNotMatch(JSON.stringify(kept.after.description),new RegExp(videoId));
});
test("a subsection heading is accepted and a script is not",()=>{
  validateRichText(`<h2 class="air-part-title">Partie</h2><h3>Sous-partie</h3><p>Texte.</p>`);
  assert.throws(()=>validateRichText("<h3><script>x</script></h3>"),/HTML/);
});
test("R2 PDF carousel survives the existing display normalizer",()=>{
  const media=[{id:"carousel_123",type:"carousel",title:"PDF",items:[{id:"document_123",type:"file",url:"https://media.patrickroziel.com/test.pdf"}]}];assert.deepEqual(normalizeInlinePostMedia(media),media);
});
test("language-scoped inline illustrations stay with their locale and untagged legacy media stays shared",()=>{
 const media=[
  {id:"fr-image-123",type:"image",url:"https://media.patrickroziel.com/fr.png",locale:"fr"},
  {id:"en-image-123",type:"image",url:"https://media.patrickroziel.com/en.png",locale:"en"},
  {id:"shared-1234",type:"image",url:"https://media.patrickroziel.com/shared.png"},
 ];
 assert.deepEqual(inlineMediaForLocale(media,"fr").map(item=>item.id),["fr-image-123","shared-1234"]);
 assert.deepEqual(inlineMediaForLocale(media,"en").map(item=>item.id),["en-image-123","shared-1234"]);
});
test("backup encryption detects tampering and record substitution",()=>{
  process.env.EDITORIAL_CRYPTO_KEY=randomBytes(32).toString("base64");const source={privateText:"CONFIDENTIAL",token:"secret"};const sealed=seal(source,"record-a");assert.ok(!JSON.stringify(sealed).includes("CONFIDENTIAL"));assert.deepEqual(unseal(sealed,"record-a"),source);assert.throws(()=>unseal(sealed,"record-b"));assert.throws(()=>unseal({...sealed,tag:randomBytes(16).toString("base64")},"record-a"));
});
test("disabled writes and unisolated Vercel previews fail closed",()=>{
  const old={...process.env};try{process.env.EDITORIAL_MCP_ENABLED="false";assert.throws(()=>assertEnabled());process.env.EDITORIAL_MCP_ENABLED="true";process.env.EDITORIAL_WRITES_ENABLED="false";assert.throws(()=>assertEnabled(true));process.env.EDITORIAL_WRITES_ENABLED="true";process.env.VERCEL_ENV="preview";delete process.env.R2_STORE_PREFIX;assert.throws(()=>assertEnabled(true),/isolé/);process.env.R2_STORE_PREFIX="patrick-roziel/sandbox/test";assert.doesNotThrow(()=>assertEnabled(true));}finally{for(const key of Object.keys(process.env))if(!(key in old))delete process.env[key];Object.assign(process.env,old);}
});

async function oauthFixture(){
  process.env.EDITORIAL_BASE_URL="https://patrickroziel.com";const store=new MemoryStore();const oauth=new EditorialOAuth(store);const client=await oauth.register({redirect_uris:["https://chatgpt.com/connector_platform_oauth_redirect"],token_endpoint_auth_method:"none"});
  const verifier=randomBytes(32).toString("base64url");const params=new URLSearchParams({client_id:client.client_id,redirect_uri:client.redirect_uris[0] as string,response_type:"code",state:"test-state",resource:resourceUrl(),scope:owner.scopes.join(" "),code_challenge_method:"S256",code_challenge:Buffer.from(sha256(verifier),"hex").toString("base64url")});
  const pending=await oauth.start(params);const redirect=await oauth.authorize(pending,true);const code=new URL(redirect).searchParams.get("code")!;
  const tokenForm=new URLSearchParams({grant_type:"authorization_code",client_id:client.client_id,code,redirect_uri:client.redirect_uris[0] as string,resource:resourceUrl(),code_verifier:verifier});
  return {store,oauth,client,params,pending,redirect,tokenForm};
}
test("OAuth exact redirect allowlist rejects open redirects and foreign clients",async()=>{
  const oauth=new EditorialOAuth(new MemoryStore());for(const uri of ["https://evil.example/callback","https://chatgpt.com.evil.example/callback","https://chatgpt.com/connector_platform_oauth_redirect?evil=1"]){await assert.rejects(oauth.register({redirect_uris:[uri]}),/retour/);}
});
test("OAuth owner consent, PKCE S256, audience and single-use codes",async()=>{
  const f=await oauthFixture();assert.equal(new URL(f.redirect).searchParams.get("state"),"test-state");assert.equal(new URL(f.redirect).searchParams.get("iss"),"https://patrickroziel.com");
  const bad=new URLSearchParams(f.tokenForm);bad.set("code_verifier",randomBytes(32).toString("base64url"));await assert.rejects(f.oauth.token(bad));
  const wrongResource=new URLSearchParams(f.tokenForm);wrongResource.set("resource","https://evil.example");await assert.rejects(f.oauth.token(wrongResource),/Ressource/);
  const tokens=await f.oauth.token(f.tokenForm);assert.equal((await f.oauth.authenticate(tokens.access_token)).subject,"307225840");assert.ok(tokens.refresh_token);await assert.rejects(f.oauth.token(f.tokenForm));
  await assert.rejects(f.oauth.authorize(f.pending,false),/propriétaire/);await assert.rejects(f.oauth.authorize(f.pending,true));
});
test("refresh-token replay revokes its entire connection; explicit revoke stops access",async()=>{
  const f=await oauthFixture();const tokens=await f.oauth.token(f.tokenForm);const form=new URLSearchParams({grant_type:"refresh_token",client_id:f.client.client_id,resource:resourceUrl(),refresh_token:tokens.refresh_token!});
  const renewed=await f.oauth.token(form);await f.oauth.authenticate(renewed.access_token);await assert.rejects(f.oauth.token(form));await assert.rejects(f.oauth.authenticate(renewed.access_token));
  const g=await oauthFixture();const second=await g.oauth.token(g.tokenForm);await g.oauth.revoke(new URLSearchParams({client_id:g.client.client_id,token:second.access_token}));await assert.rejects(g.oauth.authenticate(second.access_token));
});
test("consent is reused across reloads, survives a missing cookie, and still rejects a stale or forged form",async()=>{
  process.env.EDITORIAL_BASE_URL="https://patrickroziel.com";
  const store=new MemoryStore();const oauth=new EditorialOAuth(store);
  const client=await oauth.register({redirect_uris:["https://chatgpt.com/connector_platform_oauth_redirect"],token_endpoint_auth_method:"none"});
  const open=async()=>{
    const verifier=randomBytes(32).toString("base64url");
    const params=new URLSearchParams({client_id:client.client_id,redirect_uri:"https://chatgpt.com/connector_platform_oauth_redirect",response_type:"code",state:"state-"+verifier.slice(0,8),resource:resourceUrl(),scope:"editorial:read",code_challenge_method:"S256",code_challenge:Buffer.from(sha256(verifier),"hex").toString("base64url")});
    return oauth.start(params);
  };
  const first=await open();
  const secret=await oauth.issueConsent(first);
  assert.equal(await oauth.issueConsent(first),secret);
  const digest=sha256(`${first}:${secret}`);
  const fresh=await oauth.consumeConsent(first,digest,undefined);
  assert.equal(fresh.ok,true);assert.equal(fresh.cookie,"absent");assert.equal(fresh.formulaire,"correspondance");
  assert.equal((await oauth.consumeConsent(first,digest,digest)).formulaire,"expiré");
  const second=await open();
  const secondSecret=await oauth.issueConsent(second);
  const other=await oauth.consumeConsent(second,sha256(`${second}:${secondSecret}`),digest);
  assert.equal(other.ok,true);assert.equal(other.cookieCorrespondance,"échouée");
  const legacy=await open();const legacyDigest=sha256(`${legacy}:legacy-secret`);
  assert.equal((await oauth.consumeConsent(legacy,legacyDigest,undefined)).formulaire,"absent");
  assert.equal((await oauth.consumeConsent(legacy,legacyDigest,legacyDigest)).ok,true);
});
test("concurrent authorization code redemption issues only one token pair",async()=>{
  const f=await oauthFixture();const results=await Promise.allSettled([f.oauth.token(f.tokenForm),f.oauth.token(f.tokenForm)]);assert.equal(results.filter((r)=>r.status==="fulfilled").length,1);
});

test("native Lights create, replay and partial updates preserve unrelated portfolio records", async () => {
  const { service, data, store } = await fixture();
  for (const [kind, url] of [
    ["video", "https://youtu.be/yuvjde4LCZE"], ["image", "https://example.org/a.jpg"],
    ["x", "https://x.com/author/status/12345"], ["words", undefined], ["quote", undefined],
    ["instagram", "https://www.instagram.com/p/abc/"],
  ] as const) {
    const input = { id: randomUUID(), operation: "create", kind, url, textFr: "Français", textEn: "English", status: "published" } as const;
    const created = await service.publishLight(owner, input);
    assert.equal(created.verified, true);
    assert.equal((await service.publishLight(owner, input)).replayed, true);
    await assert.rejects(service.publishLight(owner, {...input, textFr: "Conflict"}), /déjà/);
    const changed = await service.publishLight(owner, { operation: "update", id: input.id, kind, textEn: "Updated" });
    assert.equal(changed.text, input.textFr);
    assert.equal(changed.url, created.url);
    assert.equal(changed.postedAt, created.postedAt);
    assert.equal(changed.visible, true);
    assert.equal(changed.textEn, "Updated");
  }
  const state = (await service.current()).value.data;
  assert.deepEqual(state.lightNotes.at(-1), data.lightNotes[0]);
  assert.deepEqual(state.socialPosts, data.socialPosts);
  store.failBackup = true;
  await assert.rejects(service.publishLight(owner, {operation:"create", id:randomUUID(), kind:"words", textFr:"Brouillon"}), /backup/);
  assert.deepEqual((await service.current()).value.data, state);
});

test("explicit identical English editions refresh only supplied fingerprints without changing content or media",async()=>{
  const {data}=await fixture();
  const post=data.socialPosts[0];
  const emptyStamp=sha256("").slice(0,32);
  post.englishSources={title:emptyStamp,description:emptyStamp};
  const title=post.title as {fr:string;en:string};
  const description=post.description as {fr:string;en:string};
  const base={operation:"update" as const,id:post.id,expectedVersion:versionOf(post)};
  const confirmed=buildPost(data,{...base,changes:{title:{en:title.en},description:{en:description.en}}}).after;
  assert.deepEqual(confirmed,{...post,englishSources:{title:sha256(title.fr).slice(0,32),description:sha256(description.fr).slice(0,32)}});
  const frenchOnly=buildPost(data,{...base,changes:{title:{fr:title.fr+" !"}}}).after;
  assert.equal(frenchOnly.englishSources?.title,emptyStamp);
  assert.equal(frenchOnly.englishSources?.description,emptyStamp);
  const titleOnly=buildPost(data,{...base,changes:{title:{en:title.en}}}).after;
  assert.equal(titleOnly.englishSources?.title,sha256(title.fr).slice(0,32));
  assert.equal(titleOnly.englishSources?.description,emptyStamp);
  const unrelated=buildPost(data,{...base,changes:{tags:["test"]}}).after;
  assert.deepEqual(unrelated.englishSources,post.englishSources);
});
