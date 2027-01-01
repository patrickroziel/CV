// Run in a private local/CI environment with Chromium and WebKit installed.
import assert from "node:assert/strict";
import {chromium,webkit} from "playwright";
import {originalPaths} from "./source-paths.mjs";
const base=process.env.MEDIA_TEST_BASE;
assert.ok(base&&new URL(base).protocol==="https:"&&new URL(base).hostname.endsWith(".patrickroziel.workers.dev"),"Explicit isolated MEDIA_TEST_BASE required");
const baseline=process.env.MEDIA_BASELINE||"https://patrickroziel.com";
assert.ok(new URL(baseline).origin===baseline);
const routes=process.env.MEDIA_TEST_ROUTES?JSON.parse(process.env.MEDIA_TEST_ROUTES):[...originalPaths];
assert.ok(Array.isArray(routes)&&routes.length&&routes.every(p=>/^\/[A-Za-z0-9_%./-]+$/.test(p)&&!p.includes("..")&&!p.startsWith("//")));
const expectedFigures={"chapitre-3-":3,"chapter-3-":3,"rozdzial-3-":3,"chapitre-4-":6,"chapter-4-":6,"rozdzial-4-":6,"chapitre-5-":2,"chapter-5-":2,"rozdzial-5-":2,"chapitre-7-":1,"chapter-7-":1,"rozdzial-7-":1};
function inventory(){
 const asset=i=>{
   const url=i.getAttribute("src")||"";
   const id=url.match(/\/api\/editorial\/assets\/([a-f0-9-]{36}\/[^?&#]+)/)?.[1];
   return id||url;
 };
 const figures=[...document.querySelectorAll("main figure")].map(f=>({
   images:[...f.querySelectorAll("img")].map(asset),
   caption:f.querySelector("figcaption")?.textContent?.trim()||""
 }));
 const protectedImages=[...document.querySelectorAll("main img")].map(asset).filter(s=>/^[a-f0-9-]{36}\//.test(s));
 return {title:document.querySelector("h1")?.textContent?.trim(),hasMain:!!document.querySelector("main"),figures,protectedImages};
}
for(const [name,engine] of [["chromium",chromium],["webkit",webkit]]){
 const browser=await engine.launch();
 try{
  const staticContext=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844},serviceWorkers:"block"});
  const liveContext=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block",hasTouch:true,deviceScaleFactor:3});
  const raw=await staticContext.newPage(),live=await liveContext.newPage();
  for(const path of routes){
   const initial=await raw.goto(baseline+path,{waitUntil:"domcontentloaded",timeout:30000});
   assert.equal(initial?.status(),200,path+" baseline");
   const before=await raw.evaluate(inventory);
   assert.ok(before.hasMain&&before.title,path+" baseline empty");
   const slug=path.split("/").pop();
   const min=Object.entries(expectedFigures).find(([s])=>slug.startsWith(s))?.[1];
   if(min!==undefined)assert.equal(before.figures.length,min,path+" archive figure count");
   const result=await live.goto(base+path,{waitUntil:"domcontentloaded",timeout:30000});
   assert.equal(result?.status(),200,path+" candidate");
   await live.waitForTimeout(1800);
   const after=await live.evaluate(inventory);
   assert.equal(after.title,before.title,path+" title");
   assert.deepEqual(after.figures,before.figures,path+" figures, order and captions");
   assert.deepEqual(after.protectedImages,before.protectedImages,path+" protected images");
   for(const image of await live.locator("main figure img").all()){
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(async i=>{await i.decode();if(!i.naturalWidth||!i.naturalHeight||!i.getBoundingClientRect().width)throw Error("Image not displayed");});
   }
   console.log(name,path,before.figures.length,after.figures.length,"PASS");
  }
  await staticContext.close();await liveContext.close();
 }finally{await browser.close()}
}
