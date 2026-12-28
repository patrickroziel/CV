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

test("late translation promotes only a provisional address",()=>{
  const a=applyArticleSeo(post("late",{fr:"Été"}),null,[]);
  assert.equal(a.seo?.modeEn,"provisional");
  const b=applyArticleSeo({...a,title:{fr:"Été",en:"Summer"}},a,[a],a.seo);
  assert.equal(b.seo?.slugEn,"summer");
  assert.equal(b.seo?.modeEn,"auto");
  assert.equal(articleId("notes","ete",[b]),a.id);
  const c=applyArticleSeo({...a},a,[a],{slugEn:"personal"});
  assert.equal(applyArticleSeo({...c,title:b.title},c,[c]).seo?.slugEn,"personal");
  assert.equal(applyArticleSeo({...c,title:b.title},c,[c],{slugEn:""}).seo?.slugEn,"summer");
});
test("approved Polish chapters retain historical routes",()=>{
  const routes=articleRoutes();
  for(let n=0;n<=6;n++){
    const id=articleId("notes","rozdzial-"+n,[]);
    assert.ok(routes[id]?.pl?.startsWith("rozdzial-"+n+"-"));
    assert.equal(articleId("notes",routes[id]!.pl!,[]),id);
  }
  assert.equal(publicArticlePath("/notes/preface-thinking-too-much-adapting-searching-for-peace","en"),"/notes/preface-why-do-we-try-to-understand-everything");
});
test("English first and trilingual book",()=>{
  const a=applyArticleSeo(post("tri",{en:"Chapter 8"},{category:"Livre",subtitle:{en:"Why?"}}),null,[]);
  const b=applyArticleSeo({...a,title:{fr:"Chapitre 8",en:"Chapter 8",pl:"Rozdział 8"},subtitle:{fr:"Pourquoi ?",en:"Why?",pl:"Dlaczego?"}},a,[a]);
  assert.equal(b.seo?.slugFr,"chapitre-8-pourquoi");
  assert.equal(b.seo?.slugPl,"rozdzial-8-dlaczego");
  assert.equal(articleRoutes([b]).tri.pl,undefined);
});
test("chapter 7 preserves historical paths and switches to the Polish edition",()=>{
  const path="/notes/e26e805d-ff72-4f82-a684-43da8a7f6df7";
  const urls={fr:"/fr/notes/chapitre-7-quest-ce-qui-nous-met-en-mouvement",en:"/notes/chapter-7-what-sets-us-in-motion",pl:"/pl/notes/rozdzial-7-co-wprawia-nas-w-ruch"};
  for(const from of [...Object.values(urls),"/pl/notes/rozdzial-7",urls.fr.slice(3)]) {
    for(const [lang,to] of Object.entries(urls)) assert.equal(languageUrl(from,lang),to);
  }
  assert.equal(internalArticlePath(urls.en),path);
});
test("portfolio and collections resolve both ways",()=>{
  assert.equal(languageUrl("/fr/work/projets/social-cuts-influenceurs#video","en"),"/work/projects/influencer-social-cuts#video");
  assert.equal(languageUrl("/air/collections/servant","fr"),"/fr/scope/collections/servant-anatomie-dune-famille");
  assert.equal(languageUrl("/sitemap","fr"),"/fr/plan-du-site");
});
test("epilogue migration honors an explicit custom address",()=>{
  const id="a06e5c7f-4234-4dcf-9e45-19e1f06b39a2";
  const slug="epilogue-et-si-ce-netait-pas-a-nous-de-tout-comprendre";
  const p=post(id,"Épilogue",{seo:{slugEn:slug,slugFr:slug}});
  assert.equal(languageUrl("/notes/"+slug,"en",articleRoutes([p])),"/notes/epilogue-what-if-it-wasnt-up-to-us-to-understand-everything");
  assert.equal(articleId("notes","epilog",[p]),id);
  assert.equal(articleRoutes([{...p,seo:{...p.seo,modeEn:"manual"}}])[id].en,slug);
});
test("the remaining French-only record promotes its fallback on later translation",()=>{
  const slug="le-sel-entre-protection-equilibre-et-sterilite";
  const p=post("a8f4c630-3d91-4bc7-9e2f-202612270001",{fr:"Le sel"},{seo:{slugEn:slug,slugFr:slug}});
  const b=applyArticleSeo({...p,title:{fr:"Le sel",en:"English test title"}},p,[p]);
  assert.equal(b.seo?.slugEn,"english-test-title");
  assert.equal(b.seo?.slugFr,slug);
});
