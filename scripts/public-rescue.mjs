// Public, anonymous, sitemap-only snapshot. Never read credentials or call storage.
import {mkdir, writeFile} from "node:fs/promises";
import {dirname} from "node:path";
import {parseDocument, DomUtils as dom} from "htmlparser2";
const origin="https://patrickroziel.com";
const out=".rescue-public";
await mkdir(out); // refuse to mix releases
async function save(path,data){
  if(!/^\/[a-zA-Z0-9._%/-]+$/.test(path)||path.includes(".."))throw Error("Unsafe path");
  await mkdir(dirname(out+path),{recursive:true});
  await writeFile(out+path,data);
}
async function get(path){
  const u=new URL(path,origin);
  if(u.origin!==origin)throw Error("External URL");
  const res=await fetch(u,{redirect:"manual",signal:AbortSignal.timeout(15000),headers:{"Accept-Language":"fr","User-Agent":"PatrickRozielPublicSnapshot/1.0"}});
  if(res.status!==200||/private|no-store/i.test(res.headers.get("cache-control")||"")&&res.headers.has("set-cookie"))throw Error("HTTP "+res.status);
  return res;
}
const xml=await (await get("/sitemap.xml")).text();
const allowed=/^\/(?:(?:fr|en|pl|es)(?:\/|$))?(?:(?:notes|scope|air|work|lights)(?:\/[a-zA-Z0-9_%.-]+)*)?$/;
const pages=new Set([...xml.matchAll(/https:\/\/patrickroziel\.com(\/[^"<]*)/g)].map(m=>m[1]).filter(p=>allowed.test(p)&&!p.includes("..")));
if(pages.size<10||pages.size>700)throw Error("Unexpected sitemap");
const assets=new Set(), links=[], failed=[];
const escape=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const banner='<nav style="position:relative;z-index:9999;background:#101827;color:white;padding:12px"><a href="/archive">☰ Index</a> · Lecture seule / Read only / Tylko odczyt / Solo lectura</nav>';
function media(url){
  if(!url.startsWith("/api/media/photo?")&&!url.startsWith("/_next/image?"))return url;
  const q=new URL(url,origin).searchParams;
  const src=q.get("src")||q.get("url")||"";
  return src.startsWith("https://media.patrickroziel.com/patrick-roziel/")?src:url;
}
async function snapshot(path){
  const res=await get(path);
  if(!res.headers.get("content-type")?.includes("text/html"))throw Error("Not HTML");
  const doc=parseDocument(await res.text());
  const tags=name=>dom.getElementsByTagName(name,doc);
  const title=dom.textContent(tags("title")[0]).trim();
  if(!title||!tags("body").length||tags("meta").some(e=>e.attribs.name==="robots"&&/noindex/i.test(e.attribs.content)))throw Error("Excluded");
  for(const name of ["script","form","object","embed","button"])for(const el of tags(name))dom.removeElement(el);
  for(const el of tags("link"))if(["preload","modulepreload","prefetch"].includes(el.attribs.rel))dom.removeElement(el);
  for(const el of dom.findAll(()=>true,doc.children)){
    const a=el.attribs;
    for(const k of Object.keys(a))if(/^on/i.test(k))delete a[k];
    if(a.src)a.src=media(a.src);
    if(a.srcset?.includes("/api/")||a.srcset?.includes("/_next/image"))delete a.srcset;
    if(el.name==="link"&&a.rel==="stylesheet"&&a.href?.startsWith("/_next/static/"))assets.add(a.href.split("?")[0]);
    if(a.src?.startsWith("/_next/static/"))assets.add(a.src.split("?")[0]);
  }
  if(dom.textContent(tags("body")[0]).trim().length<80)throw Error("Empty");
  const html=dom.getOuterHTML(doc).replace(/<body[^>]*>/i,m=>m+banner);
  await save((path==="/" ? "/index":path)+".html",html);
  links.push('<li><a href="'+path+'">'+escape(title)+'</a> '+path.split("/")[1]+'</li>');
}
const queue=[...pages];
async function run(){
  while(queue.length){
    const path=queue.shift();
    try{await snapshot(path)}catch(e){failed.push(path);console.log("Skipped",path,e.message)}
    if(failed.length>35)throw Error("Too many unavailable pages");
    await new Promise(resolve=>setTimeout(resolve,150));
  }
}
await Promise.all([run(),run()]);
for(const path of assets){
  const res=await get(path);
  const bytes=Buffer.from(await res.arrayBuffer());
  if(path.endsWith(".css"))for(const m of bytes.toString().matchAll(/url\(["']?([^)"']+)/g)){
    const u=new URL(m[1],origin+path);
    if(u.origin===origin&&u.pathname.startsWith("/_next/static/"))assets.add(u.pathname);
  }
  await save(path,bytes);
}
console.log("Snapshot",pages.size,links.length,assets.size,failed.length);
if(!assets.size||links.length<pages.size*.85||["/fr/notes","/fr/work","/fr/scope","/fr/lights"].some(p=>!pages.has(p)||failed.includes(p)))throw Error("Incomplete core");
await save("/archive.html",'<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Index · Patrick Roziel</title>'+banner+'<ul>'+links.sort().join("")+'</ul>');
await save("/404.html",'<meta charset="utf-8">'+banner);
await save("/robots.txt","User-agent: *\nDisallow: /\n");
await save("/_headers","/*\n  X-Robots-Tag: noindex, nofollow\n  Content-Security-Policy: script-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'\n");
