import { chromium } from "playwright";
import fs from "node:fs/promises";
const articles=[["80887fda-4296-49dc-b67a-fed977ae222f",4],["a4715f71-e99d-46c8-a109-390a3c4f8382",6],["8c29a6d4-1307-4e56-9a1f-37f8d2b04c65",6],["a4c26d00-73ba-4a63-8cfe-202612030011",5],["a4c26d00-73ba-4a63-8cfe-202612030012",5],["a4c26d00-73ba-4a63-8cfe-202612030023",5],["a4c26d00-73ba-4a63-8cfe-202612120101",3],["a4c26d00-73ba-4a63-8cfe-202612120102",3],["a4c26d00-73ba-4a63-8cfe-202612120103",3],["a4c26d00-73ba-4a63-8cfe-202612120104",3],["a4c26d00-73ba-4a63-8cfe-202612120105",3],["a4c26d00-73ba-4a63-8cfe-202612120106",3],["a4c26d00-73ba-4a63-8cfe-202612120107",3],["a4c26d00-73ba-4a63-8cfe-202612120108",3],["a4c26d00-73ba-4a63-8cfe-202612120109",3]];
const base=process.env.SCOPE_BASE||"https://patrickroziel.com";
const failures=[],reports=[];
const browser=await chromium.launch({headless:true});
await fs.mkdir("scope-visual-results",{recursive:true});
try {
 for(const [width,height] of [[390,844],[820,1180],[1440,900]])for(const colorScheme of ["light","dark"])for(const locale of ["fr","en"]){
  const context=await browser.newContext({viewport:{width,height},colorScheme,locale:locale==="fr"?"fr-FR":"en-US"});
  const page=await context.newPage();
  for(const [id,expected] of articles){
   const key=id.slice(-12)+"-"+locale+"-"+width+"-"+colorScheme;
   try{
    const response=await page.goto(base+(locale==="fr"?"/fr":"")+"/air/"+id,{waitUntil:"domcontentloaded",timeout:30000});
    if(!response?.ok())throw Error("HTTP "+response?.status());
    await page.locator("figure.alice-infographic").first().waitFor({timeout:15000});
    const result=await page.evaluate(()=>{
     const figures=[...document.querySelectorAll("article figure.alice-infographic")];
     const notes=[...document.querySelectorAll("article a.explanatory-note-call")];
     const badNotes=notes.filter(a=>{const target=document.getElementById(a.hash.slice(1));return !target||!a.id||!target.querySelector('a[href="#'+a.id+'"]')&&!document.querySelector('a[href="#'+a.id+'"]')}).length;
     return {figures:figures.length,hidden:figures.filter(f=>!f.getBoundingClientRect().height||!f.getBoundingClientRect().width).length,clipped:figures.filter(f=>f.scrollWidth>f.clientWidth+3).length,pageOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+3,notes:notes.length,badNotes,titles:[...document.querySelectorAll("article .rich-link-card-title")].map(x=>x.textContent),background:figures[0]?getComputedStyle(figures[0]).backgroundImage:""};
    });
    reports.push({key,...result});
    if(result.figures!==expected||result.hidden||result.clipped||result.pageOverflow||result.badNotes)failures.push({key,...result,expected});
    if([articles[0][0],articles[3][0],articles[9][0],articles[14][0]].includes(id))await page.locator("figure.alice-infographic").first().screenshot({path:"scope-visual-results/"+key+".png",timeout:15000});
   }catch(e){failures.push({key,error:String(e)});}
  }
  await context.close();
 }
} finally{await browser.close();}
await fs.writeFile("scope-visual-results/report.json",JSON.stringify({reports,failures},null,2));
console.log(JSON.stringify({total:reports.length,failures,examples:reports.slice(0,15)},null,2));
if(failures.length)process.exitCode=1;
