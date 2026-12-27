import test from "node:test";
import assert from "node:assert/strict";
import {applyArticleSeo,articleRoutes,articleId,internalArticlePath,publicArticlePath,suggestedArticleSlug,ArticleSeoError} from "../src/lib/seo-article-routes";
import {languageUrl} from "../src/lib/editions/urls";
import type {SocialPost} from "../src/lib/types";
const post=(id:string,title:SocialPost["title"],extra:Partial<SocialPost>={}):SocialPost=>({id,title,description:"Body",visible:true,date:"2026-12-26",youtubeUrl:null,fileUrl:null,fileKind:null,fileName:null,order:0,tags:[],...extra});
test("new localized unique slugs remain stable after title edits",()=>{
  const a=applyArticleSeo(post("new-a",{en:"A New Story",fr:"Une nouvelle histoire"}),null,[]);
  assert.equal(a.seo?.slugEn,"a-new-story");assert.equal(a.seo?.slugFr,"une-nouvelle-histoire");
  const b=applyArticleSeo(post("new-b",{en:"A New Story",fr:"Une nouvelle histoire"}),null,[a]);
  assert.equal(b.seo?.slugEn,"a-new-story-2");
  assert.deepEqual(applyArticleSeo({...a,title:"Other title"},a,[a,b]).seo,a.seo);
  assert.equal(languageUrl("/notes/new-a","fr",articleRoutes([a,b])),"/fr/notes/une-nouvelle-histoire");
  assert.equal(articleId("notes","une-nouvelle-histoire",[a,b]),"new-a");
  assert.equal(internalArticlePath("/notes/a-new-story",articleRoutes([a,b])),"/notes/new-a");
});
test("manual edits preserve aliases; collisions and reserved paths are rejected",()=>{
  const a=applyArticleSeo(post("new-a","Mon titre"),null,[]);
  const b=applyArticleSeo(post("new-b","Other"),null,[a]);
  const edited=applyArticleSeo({...a},a,[a,b],{slugEn:"new-title",titleEn:"SEO title"});
  assert.equal(edited.seo?.slugFr,"mon-titre");
  const twice=applyArticleSeo({...edited},edited,[edited,b],{slugFr:"titre-francais"});
  assert.ok(twice.seo?.aliases?.includes("mon-titre"));
  assert.equal(articleId("notes","mon-titre",[twice]),a.id);
  assert.equal(publicArticlePath("/notes/mon-titre","en",articleRoutes([edited])),"/notes/new-title");
  assert.throws(()=>applyArticleSeo({...a},a,[a,b],{slugEn:"other"}),ArticleSeoError);
  assert.throws(()=>applyArticleSeo({...a},a,[a,b],{slugEn:"films"}),ArticleSeoError);
});
test("drafts receive automatic slugs on first publication",()=>{
  const d=applyArticleSeo(post("draft-a","Brouillon",{visible:false}),null,[]);
  assert.equal(d.seo,undefined);
  assert.equal(applyArticleSeo({...d,visible:true},d,[d]).seo?.slugFr,"brouillon");
});
test("existing article routes remain stable and historical slugs resolve",()=>{
  const p=post("e8ab85b1-169d-48e5-9ed1-f078a475a4c9","Changed title");
  const a=applyArticleSeo(p,p,[p],{descriptionFr:"Description SEO"});
  assert.equal(a.seo?.slugFr,"un-ange-parmi-les-vivants");
  const b=applyArticleSeo(a,a,[a],{slugFr:"un-ange"});
  assert.equal(articleId("notes","un-ange-parmi-les-vivants",[b]),p.id);
  assert.equal(languageUrl("/notes/"+p.id,"fr",articleRoutes([b])),"/fr/notes/un-ange");
  assert.equal(suggestedArticleSlug({title:"Chapitre 1",subtitle:"Le départ",category:"Livre"},"fr"),"chapitre-1-le-depart");
});

test("chapter 7 preserves historical paths and switches to the Polish edition",()=>{
  const path="/notes/e26e805d-ff72-4f82-a684-43da8a7f6df7";
  const urls={fr:"/fr/notes/chapitre-7-quest-ce-qui-nous-met-en-mouvement",en:"/notes/chapitre-7-quest-ce-qui-nous-met-en-mouvement",pl:"/pl/notes/rozdzial-7"};
  for(const from of Object.values(urls)) {
    for(const [lang,to] of Object.entries(urls)) assert.equal(languageUrl(from,lang),to);
  }
  assert.equal(internalArticlePath(urls.en),path);
});
