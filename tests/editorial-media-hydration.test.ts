import test from "node:test";
import assert from "node:assert/strict";
import { normalizeFeaturedEmbed, protectedEditorialAssetPath } from "../src/lib/featured-embed";
import { inlineMediaForLocale } from "../src/lib/post-inline-media";
const path="/sandbox-media00000000000/api/editorial/assets/50c982e7-f0ae-4324-aae1-cb1a44a4e639/sample.png";
test("frozen reader retains the original image, locale, caption and alt",()=>{
 const item={id:"chapter_media_fr",type:"image",url:path,locale:"fr",caption:"Légende",alt:"Illustration"};
 assert.deepEqual(normalizeFeaturedEmbed(item),{type:"image",url:path});
 assert.deepEqual(inlineMediaForLocale([item],"fr"),[item]);
 assert.deepEqual(inlineMediaForLocale([item],"pl"),[]);
});
test("guarded video and poster retain their references",()=>{
 const video=path.replace("sample.png","sample.mp4");
 assert.deepEqual(normalizeFeaturedEmbed({type:"video",url:video,posterUrl:path}),{type:"video",url:video,posterUrl:path});
 assert.equal(normalizeFeaturedEmbed({type:"video",url:path}),null);
});
test("relative media exceptions do not permit arbitrary paths or network destinations",()=>{
 for(const bad of ["/admin","//evil.example"+path,path+"/extra",path.replace("sample.png",".."),path.replace("sample.png","%2e%2e"),path.replace("sample.png","x.png?anything=1"),path.replace("50c982e7-f0ae-4324-aae1-cb1a44a4e639","bad")]){
  assert.equal(protectedEditorialAssetPath(bad),null,bad);
  assert.equal(normalizeFeaturedEmbed({type:"image",url:bad}),null,bad);
 }
});
