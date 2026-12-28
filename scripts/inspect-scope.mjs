import {chromium} from "playwright";
const base="https://patrickroziel-dynamic-sandbox.patrickroziel.workers.dev";
import {createRequire} from "node:module";
const require=createRequire(process.cwd()+"/.shadow/browser/package.json");
const pack=require("@sparticuz/chromium");
const binary=pack.default??pack;
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args.filter(a=>a!=="--single-process"),headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:900},serviceWorkers:"block"});
 await page.route("**/*",route=>{
   const h=new URL(route.request().url()).hostname;
   if(h!=="media.patrickroziel.com"&&/(^|\.)(patrickroziel\.com|vercel\.app|vercel\.com|vercel-insights\.com)$/.test(h))return route.abort();
   return route.continue();
 });
 page.on("pageerror",e=>console.log("MISMATCH",e.message.split("https:")[0],e.message.match(/args[^ ]{1,100}/)?.[0]));
 for(const path of ["/scope","/fr/scope"]){
   const response=await page.goto(base+path,{waitUntil:"domcontentloaded"});
   await page.waitForTimeout(1700);
   const html=await response.text();
   console.log("CHECK",path,response.status(),await page.evaluate(html=>{
     const initial=new DOMParser().parseFromString(html,"text/html");
     function tree(root){
       const out=[];
       for(const el of root.querySelectorAll("body *:not(script,style,link,meta,noscript)")){
         if(el.closest("svg,script,style,noscript"))continue;
         const value=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join("").trim();
         if(value)out.push([el.tagName,String(el.className).slice(0,32),value.slice(0,40)]);
       }
       return out;
     }
     const a=tree(initial),b=tree(document);
     const diff=(x,y)=>x.filter(v=>!y.some(u=>v[2]===u[2])).slice(0,8);
     return JSON.stringify({a:a.length,b:b.length,old:diff(a,b),now:diff(b,a),order:a.findIndex((v,i)=>v[2]!==b[i]?.[2])});
   },html));
 }
}finally{await browser.close()}
