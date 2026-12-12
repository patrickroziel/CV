import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PORTFOLIO } from "../src/lib/defaults";
import { getScopeCatalog, inScopeView, scopeCollectionOf, scopeNoticesVisible, type ScopeCatalog } from "../src/lib/scope";
import { coercePostCategory } from "../src/lib/post-taxonomy";
import { concealHiddenPost } from "../src/lib/post-publication";
import { buildPost, prepareSchema } from "../src/lib/server/editorial/model";
import { versionOf } from "../src/lib/server/editorial/fingerprint";
import { validateScopeCatalog } from "../src/lib/server/scope-validation";
import type { SocialPost } from "../src/lib/types";
const base={...DEFAULT_PORTFOLIO,socialPosts:[] as SocialPost[]};
const id="14175e6b-1010-4140-a100-201827d93619";
const title={fr:"Le décor d’un film",en:"The set of a film"};
const draft={operation:"create" as const,section:"scope" as const,id,status:"draft" as const,changes:{title,description:"<p>Fiche synthétique.</p>"}};

test("a standalone film and TV series use Scope categories and require no collection",()=>{
  for(const [rubricId,category] of [["films","Films"],["series","Séries"],["music-videos","Clips musicaux"]] as const){
    const {after}=buildPost(base,{...draft,changes:{...draft.changes,rubricId}});
    assert.equal(after.category,category);
    assert.equal(after.visible,false);
    assert.equal(coercePostCategory(after),category);
    assert.equal(inScopeView(after,{rubric:rubricId}),true);
    assert.equal(scopeCollectionOf(after),null);
  }
  assert.throws(()=>buildPost(base,{...draft,section:"notes",changes:{...draft.changes,rubricId:"films"}}),/Scope/);
  assert.throws(()=>buildPost(base,{...draft,section:"notes",changes:{...draft.changes,category:"Séries"}}),/Scope/);
  assert.throws(()=>buildPost(base,{...draft,section:"notes",changes:{...draft.changes,category:"Clips musicaux"}}),/Scope/);
});

test("Servant, references and editorial numbering remain separate with older client updates",()=>{
  const existing=buildPost(base,{...draft,changes:{...draft.changes,rubricId:"series",collectionId:"servant",workId:"servant",scopeNumbering:"auto",audiovisualReferences:[{season:2,episode:4}],spoilerWarning:{fr:"Jusqu’au début de l’épisode 4.",en:"Up to the start of episode 4."}}}).after;
  assert.equal(existing.episode,"1");
  const latest={...base,socialPosts:[existing]};
  const update=prepareSchema.parse({operation:"update",id,expectedVersion:versionOf(existing),changes:{tags:["fiction"]}});
  const {after}=buildPost(latest,update);
  assert.equal(after.collectionId,existing.collectionId);
  assert.equal(after.workId,existing.workId);
  assert.deepEqual(after.audiovisualReferences,existing.audiovisualReferences);
  assert.deepEqual(after.spoilerWarning,existing.spoilerWarning);
  assert.equal(after.episode,"1");
  assert.equal(inScopeView(after,{work:"servant"}),true);
  assert.equal(inScopeView(after,{collection:"servant"}),true);
  const two=buildPost(latest,{...draft,id:"2b881743-9025-4db4-b33c-aac60fe45e84",changes:{title:"Second article",description:"Plan de la suite.",rubricId:"series",collectionId:"servant",scopeNumbering:"auto"}}).after;
  assert.equal(two.episode,"2");
  assert.throws(()=>buildPost(latest,{...draft,id:two.id,changes:{title:"Autre article",description:"Analyse distincte.",rubricId:"series",collectionId:"servant",scopeNumbering:"manual",episode:"1"}}),/déjà utilisé/);
  const hidden=concealHiddenPost({...after,contentHidden:true});
  assert.equal(hidden.spoilerWarning,null);
  assert.deepEqual(hidden.audiovisualReferences,[]);
});

test("historic grouping is read-time only and catalogue deletion cannot strand a draft",()=>{
  const post=buildPost(base,{...draft,changes:{...draft.changes,subtitle:"La France, pays de la désillusion !",episode:"7"}}).after;
  assert.equal(scopeCollectionOf(post),"france-desillusion");
  assert.equal(post.collectionId,undefined);
  assert.equal(post.episode,"7");
  assert.equal(inScopeView(post,{rubric:"experiences"}),true);
  assert.equal(inScopeView(post,{rubric:"power-influence"}),false);
  const discourse=buildPost(base,{...draft,id:"a4715f71-e99d-46c8-a109-390a3c4f8382",changes:{...draft.changes,subtitle:"Discours & influence : la fabrique de l'opinion"}}).after;
  assert.equal(inScopeView(discourse,{rubric:"power-influence"}),true);
  assert.equal(getScopeCatalog().collections.find(x=>x.id==="france-desillusion")?.rubricId,"experiences");
  assert.equal(getScopeCatalog().collections.find(x=>x.id==="discours-influence")?.rubricId,"power-influence");
  const catalog=structuredClone(getScopeCatalog()) as ScopeCatalog;
  catalog.works=[];
  assert.throws(()=>validateScopeCatalog(catalog,[]),/œuvre/);
  const orphan=buildPost(base,{...draft,changes:{...draft.changes,rubricId:"series",collectionId:"servant"}}).after;
  catalog.collections=catalog.collections.filter(x=>x.id!=="servant");
  assert.throws(()=>validateScopeCatalog(catalog,[orphan]),/catalogue/);
});

test("personal account and right-of-reply notices are limited to the designated Scope collection",()=>{
 const france={universe:"air",collectionId:"france-desillusion"} as SocialPost;
 const servant={universe:"air",collectionId:"servant"} as SocialPost;
 const standalone={universe:"air",rubricId:"experiences"} as SocialPost;
 const notes={universe:"notes",collectionId:"france-desillusion"} as unknown as SocialPost;
 assert.equal(scopeNoticesVisible(france),true);
 assert.equal(scopeNoticesVisible(servant),false);
 assert.equal(scopeNoticesVisible(standalone),false);
 assert.equal(scopeNoticesVisible(notes),false);
});
