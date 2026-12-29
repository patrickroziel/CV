import {chromium} from "playwright";
const base="https://patrickroziel-continuity.patrickroziel.workers.dev";
import {createRequire} from "node:module";
const require=createRequire(process.cwd()+"/.shadow/browser/package.json");
const pack=require("@sparticuz/chromium");
const binary=pack.default??pack;
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args.filter(a=>a!=="--single-process"),headless:true});
try{
 for(const width of [390,768,1440]){
   const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:"block"});
   let blocked=0,errors=0,images=0;
   page.on("pageerror",e=>{
     errors++;
     console.log("OUTAGE_EXCEPTION",width,new URL(page.url()).pathname,e.name,e.message.slice(0,100).replace(/https?:\S+/g,"URL"),e.message.match(/Minified React error #\d+/)?.[0]??"unclassified",e.stack?.match(/[\w-]+\.js:\d+:\d+/)?.[0]??"unknown");
   });
   page.on("response",r=>{if(r.url().includes("/api/editorial/assets/")&&r.status()===200)images++});
   await page.route("**/*",route=>{
     const h=new URL(route.request().url()).hostname;
     if(h!=="media.patrickroziel.com"&&/(^|\.)(patrickroziel\.com|vercel\.app|vercel\.com|vercel-insights\.com)$/.test(h)){
       blocked++;return route.abort();
     }
     return route.continue();
   });
   const release=await (await page.request.get(base+"/release.json")).json();
   console.log("LIVE_COMMIT",release.commit,release.routes.length);
   if(release.commit!==(process.env.EXPECT_RELEASE||"2fa596c44693aaea95bb8b41cd38bcd711319204"))throw Error("unexpected release");
   const routes=new Set(release.routes);
   const pl=release.routes.find(x=>x.startsWith("/pl/notes/"));
   for(const path of ["/fr/notes","/scope","/work","/fr/lights",...(width===390?["/fr/scope",...release.routes.filter(p=>/^\/(fr\/)?g\//.test(p)).slice(0,2),pl||"/notes?lang=pl",...release.spanish.map(row=>row.path+"?lang=es"),...[...new Set(release.spanish.map(row=>"/"+row.path.split("/")[1]+"?lang=es"))]]:[])]){
     blocked=errors=images=0;
     const r=await page.goto(base+path,{waitUntil:"domcontentloaded",timeout:25000});
     await page.waitForTimeout(2000);
     const state=await page.evaluate(()=>[document.body.innerText.length,document.documentElement.scrollWidth-innerWidth,Array.from(document.images).filter(i=>i.complete&&!i.naturalWidth&&i.getBoundingClientRect().top<innerHeight).length]);
     if(path.includes("/g/")&&await page.getByText(/Cette page n.est pas disponible|This page is not available|Chargement…|Loading…/).count())process.exitCode=1;
     if(path.endsWith("?lang=es")){
       const row=release.spanish.find(x=>path===x.path+"?lang=es");
       const hasTitle=!row||(await page.locator("body").innerText()).includes(row.title);
       console.log("ES_VERIFY",path,hasTitle);
       if(!hasTitle||await page.locator("html").getAttribute("lang")!=="es")process.exitCode=1;
     }
     const links=await page.evaluate(()=>[...new Set(Array.from(document.links).filter(a=>a.origin===location.origin).map(a=>a.pathname))]);
     console.log("LINKS",path,await page.locator("html").getAttribute("lang"),links.length,links.filter(x=>!routes.has(x)&&!x.startsWith("/api/")).length);
     console.log("OUTAGE",width,path,r?.status(),...state,blocked,errors,images);
     if(r?.headers()["x-site-mode"]!=="read-only"||r?.status()!==200||!state[0]||state[1]>0||state[2]||blocked||errors)process.exitCode=1;
   }
   await page.close();
 }
}finally{await browser.close()}
