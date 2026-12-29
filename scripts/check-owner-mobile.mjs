import {chromium} from "playwright";
const base="https://patrickroziel-owner.patrickroziel.workers.dev";
import {createRequire} from "node:module";
const require=createRequire(process.cwd()+"/.shadow/browser/package.json");
const pack=require("@sparticuz/chromium");
const binary=pack.default??pack;
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args.filter(a=>a!=="--single-process"),headless:true});
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"});
 const page=await ctx.newPage();
 await page.route("**/*",route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 await page.route(base+"/",route=>route.continue({headers:{...route.request().headers(),origin:"null"}}),{times:1});
 const landing=await page.goto(base);
 console.log("OWNER_NAVIGATION",landing.status());
 if(landing.status()!==200)throw Error("Mobile navigation failed");
 await page.goto(base);
 if(await page.locator("form[action='/setup']").count()){
   const pending=page.waitForResponse(r=>r.url()===base+"/setup");
   await page.getByText("Préparer la connexion GitHub").click();
   const res=await pending;
   if(res.status()!==200)throw Error("Setup "+res.status());
   await page.locator("form[action^='https://github.com/settings/apps/new']").waitFor({state:"visible"});
   console.log("OWNER_MOBILE_FORM_OK",res.status(),await res.request().headerValue("origin")===base);
 }else{
   await page.locator("a[href='/login']").waitFor();
   console.log("OWNER_ALREADY_CONFIGURED");
 }
}finally{await browser.close()}
