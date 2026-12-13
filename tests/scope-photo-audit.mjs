import { chromium } from "playwright";
import fs from "node:fs/promises";
const articles=[[4,3],[5,1],[6,2],[9,1]], results=[],failures=[];
const browser=await chromium.launch({headless:true});
await fs.mkdir("scope-visual-results",{recursive:true});
try{
for(const [width,height] of [[390,844],[820,1180],[1440,900]])for(const locale of ["fr","en"]){
const context=await browser.newContext({viewport:{width,height},locale:locale==="fr"?"fr-FR":"en-US"});
const page=await context.newPage();
for(const [ep,count] of articles){
const key=ep+"-"+locale+"-"+width;
try{
await page.goto("https://patrickroziel.com"+(locale==="fr"?"/fr":"")+"/air/a4c26d00-73ba-4a63-8cfe-20261212010"+ep,{waitUntil:"domcontentloaded",timeout:30000});
const images=page.locator("img.scope-servant-character-photo");
await images.first().waitFor({state:"attached",timeout:15000});
const actual=await images.count();
if(actual!==count)throw Error("Expected "+count+" photos, got "+actual);
for(let i=0;i<actual;i++){
const photo=images.nth(i);
await photo.scrollIntoViewIfNeeded();
await photo.evaluate(img=>img.loading="eager");
await photo.evaluate(img=>img.decode());
}
const check=await images.evaluateAll(xs=>xs.map(img=>({alt:img.alt,width:img.naturalWidth,visible:getComputedStyle(img).display!=="none"&&img.getBoundingClientRect().width>0,overflow:img.getBoundingClientRect().right>img.closest("figure").getBoundingClientRect().right+2})));
const credit=await page.locator("figure:has(img.scope-servant-character-photo) .alice-infographic__photo-credit a").count();
if(check.some(x=>!x.width||!x.visible||x.overflow)||credit!==1)throw Error(JSON.stringify({check,credit}));
results.push({key,check,credit});
await page.locator("figure:has(img.scope-servant-character-photo)").first().screenshot({path:"scope-visual-results/"+key+".png"});
}catch(e){failures.push({key,error:String(e)})}
}
await context.close();
}
}finally{await browser.close()}
await fs.writeFile("scope-visual-results/photos.json",JSON.stringify({results,failures},null,2));
console.log(JSON.stringify({passed:results.length,failures,examples:results.slice(0,4)},null,2));
if(failures.length)process.exitCode=1;