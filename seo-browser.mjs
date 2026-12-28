import binary from '/tmp/qa/node_modules/@sparticuz/chromium/build/index.js';
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const origin='http://127.0.0.1:3100';
delete process.env.VERCEL;
const server=spawn('node',['node_modules/next/dist/bin/next','start','-p','3100','-H','127.0.0.1'],{stdio:'inherit'});
let browser;
try {
 await new Promise(r=>setTimeout(r,3000));
 process.env.AWS_EXECUTION_ENV='AWS_Lambda_nodejs20.x';const binaryPath=await binary.executablePath();browser=await chromium.launch({executablePath:binaryPath,env:{...process.env,LD_LIBRARY_PATH:'/tmp/al2023/lib:/tmp/al2/lib:'+process.env.LD_LIBRARY_PATH},args:[...binary.args,'--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [390,820,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  page.on('response',r=>{if(r.status()>=300&&r.request().isNavigationRequest())console.log('REDIRECT',r.status(),r.headers().location)});
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&['GET','HEAD'].includes(r.request().method())&&!['image','media'].includes(r.request().resourceType())?r.continue():r.abort());
  for(const path of ['/notes/chapter-7-what-sets-us-in-motion','/pl/notes/epilog-a-co-jesli-nie-do-nas-nalezy-zrozumienie-wszystkiego','/fr/work/projets/showreel-2024']){
   const raw=await fetch(origin+path,{redirect:'manual'});
   console.log('RAW',path,raw.status,raw.headers.get('location'));
   if(raw.status!==200)continue;
   const res=await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:20000}).catch(()=>null);
   if(!res)continue;
   await page.waitForTimeout(500);
   const result=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.lang,document.title,document.querySelector('link[rel=canonical]')?.href]);
   console.log('VIEWPORT',width,res.status(),JSON.stringify(result));
  }
  if(width===1440)await page.close();
 }
} finally {await browser?.close();server.kill();}
