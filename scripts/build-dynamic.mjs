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
if(config.vars.VERIFY_LIVE==="grants"){
 const {PATH,LAB_EDITOR}=process.env;
 const env={PATH,NODE_OPTIONS:"--require="+process.cwd()+"/scripts/no-vercel.cjs"};
 await mkdir(".shadow",{recursive:true});
 execFileSync("node",["--import","tsx","scripts/restore-sandbox.ts"],{stdio:"inherit",env:{...env,SANDBOX_READER_KEY:process.env.SANDBOX_READER_KEY}});
 execFileSync("node",["scripts/inspect-links.mjs"],{stdio:"inherit",env});
 const a=spawn("node",["--import","tsx","scripts/test-media-grants.ts"],{stdio:"inherit",env:{...env,LAB_EDITOR,EDITORIAL_LAB:"isolated"}});
 const b=spawn("node",["scripts/verify-continuity-media.mjs"],{stdio:"inherit",env});
 const codes=await Promise.all([a,b].map(child=>new Promise(resolve=>child.on("exit",resolve))));
 process.exit(codes.every(code=>code===0)?0:1);
}
if(config.vars.VERIFY_LIVE==="readonly"){
 const env={PATH:process.env.PATH,NODE_OPTIONS:"--require="+process.cwd()+"/scripts/no-vercel.cjs"};
 for(const file of ["continuity.test","check-owner","check-readonly"])execFileSync("node",["scripts/"+file+".mjs"],{stdio:"inherit",env});
 process.exit(0);
}
if(config.vars.VERIFY_LIVE==="continuity"){
 const {PATH,LAB_EDITOR,LAB_READER}=process.env;
 const a=spawn("node",["scripts/test-studio-remote.mjs"],{stdio:"inherit",env:{PATH,LAB_EDITOR,LAB_READER}});
 const b=spawn("node",["scripts/check-continuity.mjs"],{stdio:"inherit",env:{PATH}});
 const codes=await Promise.all([a,b].map(child=>new Promise(resolve=>child.on("exit",resolve))));
 process.exit(codes.every(code=>code===0)?0:1);
}
if(config.vars.VERIFY_LIVE==="owner-mobile"&&config.vars.OWNER_CHECK==="vault-veto"){
 execFileSync("node",["scripts/veto.test.mjs"],{stdio:"inherit",env:{PATH:process.env.PATH}});
 await mkdir(".shadow",{recursive:true});
 execFileSync("node",["--import","tsx","scripts/restore-sandbox.ts"],{stdio:"inherit"});
 execFileSync("node",["scripts/verify-vault.mjs"],{stdio:"inherit",env:{PATH:process.env.PATH}});
}
if(config.vars.VERIFY_LIVE==="owner-mobile"){
 execFileSync("node",["scripts/check-owner.mjs"],{stdio:"inherit",env:{PATH:process.env.PATH}});
 process.exit(0);
}
if(config.vars.VERIFY_LIVE==="visitors"){
 const {LAB_EDITOR,LAB_READER,PATH}=process.env;
 execFileSync("node",["scripts/test-visitors.mjs"],{stdio:"inherit",env:{LAB_EDITOR,LAB_READER,PATH}});
 process.exit(0);
}
if(config.vars.VERIFY_LIVE==="owner"){
 execFileSync("node",["scripts/check-owner.mjs"],{stdio:"inherit",env:{PATH:process.env.PATH}});
 await mkdir(".shadow",{recursive:true});
 execFileSync("node",["--import","tsx","scripts/restore-sandbox.ts"],{stdio:"inherit"});
 const posts=JSON.parse(await readFile(".shadow/public.json","utf8")).socialPosts;
 console.log("SPANISH_STORED",posts.filter(p=>p.description?.es?.trim()).length,posts.filter(p=>p.title?.es?.trim()).length);
 process.exit(0);
}
if(config.vars.VERIFY_LIVE==="inspect")process.exit(0);
if(config.vars.REMOTE_LAB==="v1"){
 const {LAB_EDITOR,LAB_READER,PATH}=process.env;
 execFileSync("node",["scripts/test-remote-lab.mjs"],{env:{LAB_EDITOR,LAB_READER,PATH},stdio:"inherit"});
}
if(config.vars.REMOTE_LAB==="chapter"){
 const {LAB_EDITOR,LAB_READER,PATH}=process.env;
 execFileSync("node",["--import","tsx","scripts/test-remote-chapter.ts"],{env:{LAB_EDITOR,LAB_READER,PATH,EDITORIAL_LAB:"isolated"},stdio:"inherit"});
}
delete process.env.LAB_EDITOR;
delete process.env.LAB_READER;
const env={...process.env,NEXT_PUBLIC_MODULAR_SEARCH:"sandbox-v2",VERCEL_ENV:"preview",MODULAR_RENDER:"sandbox-v2",NEXT_TELEMETRY_DISABLED:"1"};
const out=".dynamic-pages";
await mkdir(out);
await mkdir(".shadow");
const revision="b4cf53e9290f6b236a74762ba3812ac02e57d2d8fff892c2e0a25db3a9d5f50e";
execFileSync("node",["--import","tsx","scripts/restore-sandbox.ts"],{stdio:"inherit"});
delete env.MEDIA_IMPORT_SECRET;
delete process.env.MEDIA_IMPORT_SECRET;
delete env.SANDBOX_READER_KEY;
delete process.env.SANDBOX_READER_KEY;
env.NODE_OPTIONS=((env.NODE_OPTIONS||"")+" --require="+process.cwd()+"/scripts/no-vercel.cjs").trim();
execFileSync("node",["--import","tsx","scripts/check-modular.ts",".shadow/public.json",".shadow/files.json"],{env,stdio:"inherit"});
execFileSync("node",["--import","tsx","scripts/check-lifecycle.ts"],{env,stdio:"inherit"});
execFileSync("npm",["run","test:editorial"],{env,stdio:"inherit"});
execFileSync("node",["--test","scripts/media-hydration.test.mjs"],{env,stdio:"inherit"});
if(config.vars.MEDIA_STAGE==="vault")execFileSync("node",["scripts/verify-vault.mjs"],{env,stdio:"inherit"});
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
  if(config.vars.VERIFY_LIVE==="extended"){
    const baseline=await (await fetch("https://patrickroziel-dynamic-sandbox.patrickroziel.workers.dev/release.json",{redirect:"error",signal:AbortSignal.timeout(20000)})).json();
    assert.ok(baseline.routes.length>=297&&baseline.routes.every(path=>routes.has(path)||/^\/(fr\/)?g\//.test(path)));
    const publicData=JSON.parse(await readFile(".shadow/public.json","utf8"));
    const approved=new Set((publicData.ghostPages??[]).filter(g=>g.visible===true).map(g=>g.slug));
    for(const [,path] of xml.matchAll(/https:\/\/patrickroziel\.com(\/(?:fr\/)?g\/[a-z0-9-]{1,80})(?=["<])/g)){
      assert.ok(approved.has(path.split("/").pop()),"Unexpected supplementary page");
      routes.add(path);
    }
    assert.ok(baseline.routes.every(path=>routes.has(path)));
    console.log("SUPPLEMENTARY",approved.size,routes.size);
  }
  console.log("Public routes",routes.size);
  assert.ok(routes.size>=297&&routes.size<700);
  const {stripTypeScriptTypes}=await import("node:module");
  const rank=stripTypeScriptTypes(await readFile("src/lib/search-rank.ts","utf8"));
  await writeFile(out+"/search-worker.js",rank+"\n"+await readFile("scripts/search-worker.js","utf8"));
  for(const lang of ["fr","en"]){
    const search=await fetch(local+"/api/search?q=test&lang="+(lang==="en"?"en-US":"fr"),{headers:{"x-shadow-index":"1"}});
    const rows=await search.json();
    assert.ok(Array.isArray(rows)&&rows.length>50,"empty search index");
    await writeFile(out+"/search-"+lang+".json",JSON.stringify(rows));
    console.log("Search public",lang,rows.length);
  }
  execFileSync("node",["--import","tsx","scripts/spanish-editions.ts"],{env,stdio:"inherit"});
  const spanish=JSON.parse(await readFile(".shadow/spanish.json","utf8"));
  assert.ok(spanish.length>0,"No complete Spanish edition in pinned release");
  const variants=new Set();
  for(const entry of spanish){
    assert.ok(routes.has(entry.path),"Unknown Spanish canonical route");
    variants.add(entry.path);
    variants.add(entry.path.startsWith("/scope/")?"/scope":"/notes");
  }
  if(config.vars.VERIFY_LIVE==="extended"){
    assert.ok(/^[a-f0-9]{40}$/.test(process.env.WORKERS_CI_COMMIT_SHA||process.env.CF_PAGES_COMMIT_SHA||""),"Missing commit identity");
  }
  await writeFile(out+"/release.json",JSON.stringify({commit:process.env.WORKERS_CI_COMMIT_SHA||process.env.CF_PAGES_COMMIT_SHA||"scope-proxy-1",routes:[...routes],spanish}));
  const queue=[...routes,...[...variants].map(p=>p+"?lang=es")];
  const control=await fetch(local+"/fr/lights",{headers:{"x-shadow-control":"1"}});
  assert.equal(control.status,200);
  await writeFile(out+"/baseline-lights.html",await control.text());
  const referenced=new Set(["/notes-water-bg.png","/IMG_6076.jpeg","/lights-bg.jpg"]);
  const track=html=>{
    for(const m of html.matchAll(/["'(](\/[a-zA-Z0-9_/-]+\.(?:png|webp|jpe?g|avif|gif|svg|ico|mp4|webm))["')?]/gi))referenced.add(m[1]);
  };
  async function render(){
    while(queue.length){
      const path=queue.shift();
      let page=await fetch(local+path,{redirect:"manual",signal:AbortSignal.timeout(40000)});
      for(let hop=0;hop<3&&[301,302,307,308].includes(page.status);hop++){
        const url=new URL(page.headers.get("location"),local);
        if(!routes.has(url.pathname)||url.pathname===path)break;
        page=await fetch(local+url.pathname,{redirect:"manual",signal:AbortSignal.timeout(40000)});
      }
      assert.equal(page.status,200,path);
      const html=await page.text();
      assert.ok(html.includes("</html>")&&!/<meta[^>]+name="robots"[^>]+noindex/i.test(html),path);
      track(html);
      const variant=path.endsWith("?lang=es");
      if(variant)assert.ok(html.includes('lang="es"'),"Missing Spanish variant");
      const name=out+(variant?"/_edition/es"+path.split("?")[0]:path==="/" ? "/index":path)+".html";
      await mkdir(dirname(name),{recursive:true});
      await writeFile(name,html.replaceAll("https://patrickroziel.com/api/editorial/assets/","/sandbox-media00000000000/api/editorial/assets/").replace("<head>",'<head><script src="/sandbox-nav.js"></script>'));
    }
  }
  await Promise.all([render(),render()]);
  await cp("scripts/measure-lights.html",out+"/measure-lights.html");
  const {stat,readdir}=await import("node:fs/promises");
  for(const file of await readdir(".next/static",{recursive:true}))if(file.endsWith(".css"))track(await readFile(".next/static/"+file,"utf8"));
  for(const path of referenced){
    if(path.includes("//")||path.startsWith("/_next/"))continue;
    const asset=await stat("public"+path).catch(()=>null);
    if(!asset?.isFile()||asset.size>=24*1024*1024)continue;
    await mkdir(dirname(out+path),{recursive:true});
    await cp("public"+path,out+path);
    console.log("Bundled public asset",path);
  }
  await cp(".next/static",out+"/_next/static",{recursive:true});
  await writeFile(out+"/sandbox-nav.js",`document.addEventListener("click",event=>{
    const a=event.target.closest?.("a[href]");
    if(!a||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||a.target||a.download||a.origin!==location.origin||a.pathname===location.pathname)return;
    event.preventDefault();event.stopImmediatePropagation();location.assign(a.href);
  },true);`);
  await writeFile(out+"/robots.txt","User-agent: *\nDisallow: /\n");
  await writeFile(out+"/_headers","/*\n  X-Robots-Tag: noindex, nofollow\n");
} finally {child.kill()}

