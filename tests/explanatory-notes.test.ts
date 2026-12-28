import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PORTFOLIO } from "../src/lib/defaults";
import { migrateReferenceExplanatoryNote, notesForDisplayedBody, orderedNotes, validateExplanatoryNotes, withNoteCalls } from "../src/lib/explanatory-notes";
import { publicRichText } from "../src/lib/public-rich-text";
import { buildPost } from "../src/lib/server/editorial/model";
import { versionOf } from "../src/lib/server/editorial/fingerprint";
import { getL } from "../src/lib/i18n-content";
import { concealHiddenPost } from "../src/lib/post-publication";
import type { SocialPost } from "../src/lib/types";

const id="ce2ad409-c1f6-4f4d-bda2-3abf47c68e2b";
const noteFr={id:"note_fr1234",body:"Une définition précise."};
const noteEn={id:"note_en1234",body:"An independent explanation.",sourceUrl:"https://service-public.fr/"};
const original={...DEFAULT_PORTFOLIO,socialPosts:[] as SocialPost[]};

test("notes remain locale-specific, numbered in reading order and linked back",()=>{
  const post=buildPost(original,{operation:"create",id,section:"notes",status:"published",changes:{
    title:{fr:"Article",en:"Article"},description:{fr:`<p>Français [[NOTE:${noteFr.id}]]</p>`,en:`<p>English [[NOTE:${noteEn.id}]]</p>`},
    explanatoryNotes:{fr:[noteFr],en:[noteEn]},
  }}).after;
  assert.deepEqual(orderedNotes(getL(post.description,"en"),post.explanatoryNotes!.en!),[noteEn]);
  assert.deepEqual(orderedNotes(getL(post.description,"en"),post.explanatoryNotes!.fr!),[]);
  const markup=publicRichText(withNoteCalls(getL(post.description,"en"),post.explanatoryNotes!.en!,id));
  assert.match(markup,/href="#ex-note-ce2ad409-c1f6-4f4d-bda2-3abf47c68e2b-note_en1234"/);
  assert.match(markup,/<sup><a[^>]*>1<\/a><\/sup>/);
  const later=buildPost({...original,socialPosts:[post]},{operation:"update",id,expectedVersion:versionOf(post),changes:{tags:["test"]}}).after;
  assert.deepEqual(later.explanatoryNotes,post.explanatoryNotes);
  assert.throws(()=>validateExplanatoryNotes({...post,explanatoryNotes:{fr:[],en:[noteEn]}}),/correspondre/);
  assert.throws(()=>validateExplanatoryNotes({...post,explanatoryNotes:{fr:[{...noteFr,sourceUrl:"javascript:alert(1)"}],en:[noteEn]}}),/HTTPS/);
  assert.deepEqual(concealHiddenPost({...post,contentHidden:true}).explanatoryNotes,{});
});

test("published book chapters accept bilingual native notes and require matching calls",()=>{
  const chapter=buildPost(original,{operation:"create",id,section:"notes",status:"published",changes:{
    title:{fr:"Chapitre 3",en:"Chapter 3"},category:"Livre",chapterOrder:7,
    description:{fr:`<p>Des pierogi ruskie[[NOTE:${noteFr.id}]].</p>`,en:`<p>Some pierogi ruskie[[NOTE:${noteEn.id}]].</p>`},
    explanatoryNotes:{fr:[noteFr],en:[noteEn]},
  }}).after;
  assert.equal(orderedNotes(getL(chapter.description,"fr"),chapter.explanatoryNotes!.fr!).length,1);
  assert.match(publicRichText(withNoteCalls(getL(chapter.description,"en"),chapter.explanatoryNotes!.en!,id)),/class="explanatory-note-call"/);
  assert.throws(()=>validateExplanatoryNotes({...chapter,description:{...chapter.description as Record<string,string>,en:"<p>No call.</p>"}}),/correspondre/);
});

test("the reference article moves only its exact English note and keeps the original French text",()=>{
  const suffix="\n<h3>Explanatory note</h3>\n<p>¹ <em>Rupture conventionnelle</em> — A French procedure allowing an employer and an employee on an open-ended employment contract to agree to end that contract, subject to statutory safeguards and official approval or authorization, as applicable.</p>";
  const legacy={id:"a3d8d406-d256-4ad0-88d5-74e37a3f51a1",universe:"notes",category:"Réflexion humaine",description:{fr:"<p>Texte français inchangé.</p>",en:"<p>Agreement (rupture conventionnelle)¹. Next sentence.</p>"+suffix}} as SocialPost;
  const migrated=migrateReferenceExplanatoryNote(legacy);
  assert.notEqual(migrated,legacy);
  assert.equal(getL(migrated.description,"fr"),getL(legacy.description,"fr"));
  assert.equal(getL(migrated.description,"en"),"<p>Agreement (rupture conventionnelle)[[NOTE:note_rupture_conventionnelle]]. Next sentence.</p>");
  assert.equal(migrated.explanatoryNotes?.en?.[0]?.body,"<em>Rupture conventionnelle</em> — A French procedure allowing an employer and an employee on an open-ended employment contract to agree to end that contract, subject to statutory safeguards and official approval or authorization, as applicable.");
  assert.equal(migrateReferenceExplanatoryNote(migrated),migrated);
  assert.equal(migrateReferenceExplanatoryNote({...legacy,description:{fr:getL(legacy.description,"fr"),en:"Unrelated"}}).explanatoryNotes,undefined);
});

 test("fallback editions use the notes of the text actually displayed",()=>{
 const body="<p>Texte [[NOTE:sel-pharma-fr]]</p>";
 const fr={id:"sel-pharma-fr",body:"Source française"};
 const post={description:{fr:body,en:"<p>Independent English text.</p>"},explanatoryNotes:{fr:[fr]}};
 for(const locale of ["fr","pl","es"] as const){const shown=getL(post.description,locale);const notes=notesForDisplayedBody(post,shown,locale);assert.deepEqual(notes,[fr]);assert.match(withNoteCalls(shown,notes,id),/explanatory-note-call/);assert.equal(withNoteCalls(shown,notes,id).includes("[[NOTE:"),false);}
 assert.deepEqual(notesForDisplayedBody(post,post.description.en,"en"),[]);
 assert.deepEqual(notesForDisplayedBody(post,"<p>Excerpt [[NOTE:sel-pharma-fr]]</p>","en"),[fr]);
 });
