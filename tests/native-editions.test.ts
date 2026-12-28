import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {languageOfUrl,languageUrl} from "../src/lib/editions/urls";
import {translateField,textKey} from "../src/lib/editions/text";
import {englishPost} from "../src/lib/editions/content";
import {plainRichText,publicRichText} from "../src/lib/public-rich-text";
import type {SocialPost} from "../src/lib/types";
test("destination language survives links, fragments and legacy query parameters",()=>{
  assert.equal(languageOfUrl("/work"),"en-US");
  assert.equal(languageUrl("/notes/id?lang=en&share=1#part","fr"),"/fr/notes/id#part");
  assert.equal(languageUrl("/fr/notes/id#part","en"),"/notes/id#part");
  assert.equal(languageUrl("/notes/id","el"),"/notes/id?lang=el");
  assert.equal(languageUrl("/air/films","en"),"/scope/films");
  assert.equal(languageUrl("/air/abcdefgh#part","fr"),"/fr/scope/abcdefgh#part");
  assert.equal(languageUrl("/fr/scope/abcdefgh","en"),"/scope/abcdefgh");
  assert.equal(languageUrl("/scope/abcdefgh","el"),"/scope/abcdefgh?lang=el");
  const article="/notes/e8ab85b1-169d-48e5-9ed1-f078a475a4c9";
  assert.equal(languageUrl(article,"en"),"/notes/an-angel-among-the-living");
  assert.equal(languageUrl("/notes/an-angel-among-the-living","fr"),"/fr/notes/un-ange-parmi-les-vivants");
});
test("translation preserves heading structure, URLs and media references",()=>{
  const text='<h2 id="part-1">Mon titre</h2><p>[[MEDIA:original-1]] <a href="/notes/exemple">Lire</a></p>';
  const terms:Record<string,string>={"Mon titre":"My title","Lire":"Read"};
  const result=translateField(text,s=>terms[s]);
  assert.equal(result.complete,true);
  assert.equal(result.text,'<h2 id="part-1">My title</h2><p>[[MEDIA:original-1]] <a href="/notes/exemple">Read</a></p>');
});
test("a revised source cannot reuse a stale correction, but untranslated secondary fields cannot hide the article or its media",()=>{
  const post={title:{fr:"Titre",en:"Title"},description:{fr:"Nouveau",en:"Old"},englishSources:{description:textKey("Ancien")},inlineMedia:[]} as unknown as SocialPost;
  const pending=englishPost(post,()=>undefined);
  assert.equal(pending.editionState,"pending");
  assert.equal(typeof pending.description,"object");
  assert.equal(pending.description && typeof pending.description==="object" ? pending.description.en : "","Nouveau");
  assert.deepEqual(pending.inlineMedia,[]);
  assert.equal(englishPost(post,s=>s==="Nouveau"?"New":undefined).editionState,"translated");
  assert.equal(post.description && typeof post.description==="object" && post.description.fr,"Nouveau");
});
test("a missing image caption or alt translation keeps both the article body and image",()=>{
 const post={
  title:{fr:"Titre",en:"Title"},
  description:{fr:"<p>Corps français conservé.</p>",en:"<p>Validated English body remains visible.</p>"},
  inlineMedia:[{id:"image-0001",type:"image",url:"https://media.patrickroziel.com/article.png",alt:"Texte alternatif non traduit",caption:{fr:"Légende non traduite"}}],
 } as unknown as SocialPost;
 const result=englishPost(post,()=>undefined);
 assert.equal(result.editionState,"pending");
 assert.equal(typeof result.description,"object");
 assert.equal(result.description && typeof result.description==="object" ? result.description.en : "","<p>Validated English body remains visible.</p>");
 assert.equal(result.inlineMedia?.length,1);
 assert.equal(result.inlineMedia?.[0]?.type,"image");
});
test("display preserves article headings and emphasis with consistent plain excerpts",()=>{
 const html='<p>One &amp; two</p><h2 id="part-1"><em>Three</em></h2>';
 assert.equal(plainRichText(html),"One & two\nThree");
 assert.equal(publicRichText(html),html);
});


test("public article pages do not display a redundant edition notice",()=>{
  for(const path of ["../src/app/air/[id]/page.tsx","../src/app/notes/[id]/page.tsx"]){
    const source=readFileSync(new URL(path,import.meta.url),"utf8");
    assert.doesNotMatch(source,/EditionNotice|Read the French original/);
  }
  const notice=readFileSync(new URL("../src/components/i18n/EditionNotice.tsx",import.meta.url),"utf8");
  assert.match(notice,/return null/);
  assert.doesNotMatch(notice,/Read the French original/);
});
test("an untranslated tag does not suppress a native edition; stale body and missing notes do",()=>{
 const p={title:{en:"Book",fr:"Livre"},description:{en:"English",fr:"Français"},tags:["écriture"]} as unknown as SocialPost;
 assert.equal(englishPost(p,()=>undefined).nativeEnglish,true);
 assert.equal(englishPost({...p,englishSources:{description:textKey("Old")}},()=>undefined).nativeEnglish,false);
 assert.equal(englishPost({...p,description:{en:"Text [[NOTE:missing-note]]",fr:"Texte"}},()=>undefined).nativeEnglish,false);
});
