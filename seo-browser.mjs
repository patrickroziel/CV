import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const origin='http://127.0.0.1:3100';
const server=spawn('node',['node_modules/next/dist/bin/next','start','-p','3100','-H','127.0.0.1'],{stdio:'inherit'});
let browser;
try {
 await new Promise(r=>setTimeout(r,3000));
 browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [390,820,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&['GET','HEAD'].includes(r.request().method())&&!['image','media'].includes(r.request().resourceType())?r.continue():r.abort());
  for(const path of ['/notes/chapter-7-what-sets-us-in-motion','/pl/notes/epilog-a-co-jesli-nie-do-nas-nalezy-zrozumienie-wszystkiego','/fr/work/projets/showreel-2024']){
   const res=await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:20000});
   await page.waitForTimeout(500);
   const result=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.lang,document.title,document.querySelector('link[rel=canonical]')?.href]);
   console.log('VIEWPORT',width,res.status(),JSON.stringify(result));
  }
  await page.close();
 }
} finally {await browser?.close();server.kill();}
