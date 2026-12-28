import {mkdir,readFile,writeFile,cp} from "node:fs/promises";
import {spawn,execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {dirname} from "node:path";
import {setTimeout as sleep} from "node:timers/promises";
import assert from "node:assert/strict";
const config=JSON.parse(await readFile("wrangler.dynamic.jsonc","utf8"));
assert.equal(config.name,"patrickroziel-dynamic-sandbox");
assert.deepEqual(config.r2_buckets,[{binding:"SHADOW",bucket_name:"patrickroziel-staging-content"}]);
assert.ok(!config.route&&!config.routes&&config.assets.directory===".dynamic-pages");
const env={...process.env,VERCEL_ENV:"preview",MODULAR_RENDER:"sandbox-v2",NEXT_TELEMETRY_DISABLED:"1"};
const origin="https://patrickroziel.com";
const out=".dynamic-pages";
await mkdir(out);
await mkdir(".shadow");
const res=await fetch(origin+"/api/portfolio",{redirect:"error",signal:AbortSignal.timeout(30000)});
assert.equal(res.status,200);
const {data}=await res.json();
const json=JSON.stringify(data);
const revision=createHash("sha256").update(json).digest("hex");
assert.equal(revision,"b4cf53e9290f6b236a74762ba3812ac02e57d2d8fff892c2e0a25db3a9d5f50e","Revalidate the public snapshot and R2 before deploying");
await writeFile(".shadow/public.json",json);
execFileSync("node",["--import","tsx","scripts/check-modular.ts",".shadow/public.json",".shadow/files.json"],{env,stdio:"inherit"});
const {entries,objects}=JSON.parse(await readFile(".shadow/files.json","utf8"));
const all=new Map(objects);
for(const lang of ["fr","en"]){
  const read=k=>JSON.parse(all.get("patrick-roziel/sandbox/projection-v2/"+entries["lights/"+lang+"/"+k]));
  await writeFile(".shadow/lights-"+lang+".json",JSON.stringify({lang,revision,...read("index"),first:read("0")}));
}
execFileSync("node",["node_modules/next/dist/bin/next","build","--turbopack"],{env,stdio:"inherit"});
const local="http://localhost:3219";
const child=spawn("node",["node_modules/next/dist/bin/next","start","-H","localhost","-p","3219"],{env,stdio:"inherit"});
try {
  let xml;
  for(let i=0;i<60;i++){
    try {const r=await fetch(local+"/sitemap.xml");if(r.ok){xml=await r.text();break}}catch{}
    await sleep(500);
  }
  assert.ok(xml);
  const routes=new Set([...xml.matchAll(/https:\/\/patrickroziel\.com(\/[^"<]*)/g)].map(m=>m[1]).filter(x=>/^\/(?:(?:fr|en|pl|es)(?:\/|$))?(?:(?:notes|scope|air|work|lights)(?:\/[a-zA-Z0-9_%.-]+)*)?$/.test(x)&&!x.includes("..")));
  console.log("Public routes",routes.size);
  assert.ok(routes.size>=297&&routes.size<700);
  const queue=[...routes];
  async function render(){
    while(queue.length){
      const path=queue.shift();
      let page=await fetch(local+path,{redirect:"manual",signal:AbortSignal.timeout(40000)});
      for(let hop=0;hop<3&&[301,302,307,308].includes(page.status);hop++){
        const url=new URL(page.headers.get("location"),local);
        if(!routes.has(url.pathname)||url.pathname===path)break;
        page=await fetch(local+url.pathname,{redirect:"manual",signal:AbortSignal.timeout(40000)});
      }
      const fallback=page.status!==200;
      if(fallback){
        console.log("Public HTML fallback",path,page.status,page.headers.get("location"));
        page=await fetch(origin+path,{redirect:"error",signal:AbortSignal.timeout(20000)});
      }
      assert.equal(page.status,200,path);
      let html=await page.text();
      if(fallback)html=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"").replace(/<link[^>]+(?:as="script"|rel="modulepreload")[^>]*>/gi,"");
      assert.ok(html.includes("</html>")&&!/<meta[^>]+name="robots"[^>]+noindex/i.test(html),path);
      const name=out+(path==="/" ? "/index":path)+".html";
      await mkdir(dirname(name),{recursive:true});
      await writeFile(name,html.replace("<head>",'<head><script src="/sandbox-nav.js"></script>'));
    }
  }
  await Promise.all([render(),render()]);
  await cp("scripts/measure-lights.html",out+"/measure-lights.html");
  await cp(".next/static",out+"/_next/static",{recursive:true});
  await writeFile(out+"/sandbox-nav.js",`document.addEventListener("click",event=>{
    const a=event.target.closest?.("a[href]");
    if(!a||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||a.target||a.download||a.origin!==location.origin||a.pathname===location.pathname)return;
    event.preventDefault();event.stopImmediatePropagation();location.assign(a.href);
  },true);`);
  await writeFile(out+"/robots.txt","User-agent: *\nDisallow: /\n");
  await writeFile(out+"/_headers","/*\n  X-Robots-Tag: noindex, nofollow\n");
} finally {child.kill()}
