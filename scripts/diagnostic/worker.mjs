// Laboratory entry only. Production and the regular Safari candidate do not import this module.
import lab from "../v2-lab-site.mjs";
import {pages} from "./diagnostic-index.mjs";
import {release} from "../seo-approved.mjs";
const origin="https://patrickroziel-safari-lab.patrickroziel.workers.dev";
const route=/^\/(?:fr\/)?(?:notes|scope|lights|work)$/;
const modes=["lite","posters","flat","dry","html","text"];
const base={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const fail=status=>new Response(null,{status,headers:base});
const quiet=`<style id="diagnostic-css">
*,*::before,*::after{animation:none!important;transition:none!important;filter:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;will-change:auto!important;box-shadow:none!important;text-shadow:none!important;mix-blend-mode:normal!important;mask-image:none!important;-webkit-mask-image:none!important;scroll-behavior:auto!important}
body>div.fixed.pointer-events-none,.air-tag-ticker,.glass-glow::before,.glass-glow::after,.wallpaper-kenburns,.air-wallpaper-breathe{display:none!important}
.glass-card,.air-surface,.editorial-header,.glass-chip,.publication-index-toolbar,.section-menu-bar,.bottom-dock{background:#07141b!important;isolation:auto!important}
article,article>div,.glass-card,.air-surface,article img{transform:none!important;perspective:none!important;content-visibility:visible!important}
</style>`;
const hidden='<style>img,picture,video,iframe,canvas{display:none!important}*,*::before,*::after{background-image:none!important}</style>';
function bootstrap(mode){
 const route=/^\/(?:fr\/)?(?:notes|scope|lights|work)$/;
 // Capture before the router and before hydration. Preserve modified clicks.
 window.addEventListener("click",e=>{
  const a=e.target.closest?.("a[href]");
  if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||a.target||a.hasAttribute("download")||a.origin!==location.origin)return;
  if(!route.test(a.pathname)&&location.pathname===a.pathname)return;
  e.preventDefault();e.stopImmediatePropagation();
  const next=new URL(a.href);
  if(route.test(next.pathname))next.searchParams.set("diag",mode);
  location.assign(next);
 },true);
 if(mode!=="flat"){
  const old=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(){
   if(this.tagName==="VIDEO")return Promise.reject(new DOMException("Diagnostic","NotAllowedError"));
   return old.call(this);
  };
  HTMLVideoElement.prototype.canPlayType=()=>"";
 }
 // Local only. No URLs, texts, identifiers, polling or server calls.
 let errors=0,raf=0;
 const record=()=>{
   raf=0;
   try{
    const visible=[...document.querySelectorAll("article")].filter(n=>{
      const r=n.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0;
    });
    const data={mode,section:location.pathname.split("/").pop(),y:Math.round(scrollY),cards:document.querySelectorAll("article").length,
      visible:visible.length,titles:visible.filter(n=>n.querySelector(".entry-title")?.innerText.trim()).length,
      links:visible.filter(n=>n.querySelector("a[href]")).length,
      offscreen:document.querySelectorAll("article").length-visible.length,
      animations:document.getAnimations?.().length,
      rgbaEstimateMiB:Math.round([...document.querySelectorAll("main img")].reduce((a,i)=>a+i.naturalWidth*i.naturalHeight*4,0)/1048576),
      videos:document.querySelectorAll("video").length,playing:[...document.querySelectorAll("video")].filter(v=>!v.paused).length,
      broken:[...document.querySelectorAll("article img")].filter(i=>i.complete&&!i.naturalWidth).length,errors};
    const log=JSON.parse(sessionStorage.getItem("wk.31")||"[]");
    sessionStorage.setItem("wk.31",JSON.stringify([...log.slice(-11),data]));
   }catch{}
 };
 const schedule=()=>{if(!raf)raf=setTimeout(record,500)};
 addEventListener("error",()=>errors++);
 addEventListener("unhandledrejection",()=>errors++);
 addEventListener("load",schedule);
 addEventListener("scrollend",schedule);
 addEventListener("pagehide",record);
}
const menu=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tests Safari</title>
<style>body{font:17px/1.45 system-ui;color:#eee;background:#06151a;max-width:36em;margin:auto;padding:1em}a{display:block;color:#ace4ef;padding:.7em 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}</style>
<h1>Dernier relevé Safari</h1><pre id="last"></pre><script>try{document.getElementById("last").textContent=sessionStorage.getItem("pr.scroll.1725")||"Aucun relevé dans cet onglet"}catch{}</script><p>Comparaison isolée, sans publication. Dans Notes, descendre puis remonter, ouvrir Réflexions humaines puis Scope. Revenir ici par le bouton précédent de Safari.</p>
<a href="/fr/notes?diag=lite">A · Sans vidéo ni effets, avec React</a>
<a href="/fr/notes?diag=html">B · HTML et images différées, sans JavaScript</a>
<a href="/fr/notes?diag=text">C · HTML sans images, vidéos ni JavaScript</a>
<a href="/fr/notes?diag=posters">D · Effets actifs, vidéos coupées</a>
<a href="/fr/notes?diag=flat">E · Vidéos autorisées, effets coupés</a>
<a href="/fr/notes?diag=dry">F · React sans médias ni effets</a>
<p>B et C proposent les listes par lots de 24. Les commandes interactives sont absentes de ces deux témoins. Les pages de détail retrouvent le lecteur habituel.</p>
<details><summary>Derniers relevés locaux des variantes React</summary><pre></pre></details>
<script>addEventListener("pageshow",()=>{try{document.querySelector("details pre").textContent=JSON.parse(sessionStorage.getItem("wk.31")||"[]").map(x=>JSON.stringify(x)).join("\\n")}catch{}})</script></html>`;
async function immediate(req,u,env,mode){
 const cat=u.searchParams.get("cat")||"0",lot=u.searchParams.get("lot")||"0";
 if(!/^[0-5]$/.test(cat)||!/^[01]$/.test(lot))return fail(404);
 const ref=pages[u.pathname+"/"+cat+"/"+lot];
 if(!ref)return fail(404);
 const [id,size,count]=ref;
 const [check,obj]=await Promise.all([
   lab.fetch(new Request(origin+"/release.json"),env),
   env.DIAGNOSTIC.get("patrick-roziel/sandbox/wk-20261231/"+id)
 ]);
 if(!obj||check.status!==200||(await check.json()).commit!==release)return fail(503);
 const zip=Uint8Array.from(atob(await obj.text()),c=>c.charCodeAt(0));
 const bytes=await new Response(new Blob([zip]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
 if(bytes.byteLength!==size||Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("")!==id)return fail(503);
 const noMedia=mode==="text";
 let raw=new TextDecoder().decode(bytes);
 // The frozen vault ignores coverWidth. Use one URL only when the exact original
 // is also referenced on this page. Both uses still go through the same vault.
 const sources=new Set(Array.from(raw.matchAll(/<img [^>]*?\bsrc="([^"]+)"/g),m=>m[1]));
 raw=raw.replace(/(<img [^>]*?\bsrc=")(\/sandbox-media00000000000\/api\/editorial\/assets\/[a-f0-9-]{36}\/[\w.-]+)\?coverWidth=320"/g,
    (all,attr,url)=>sources.has(url)?attr+url+'"':all);
 raw=raw.replace('class="dark is-reader-scrolling"','class="dark"');
 if(noMedia)raw=raw.replaceAll("?diag=html","?diag=text");
 raw=raw.replace("</head>",quiet+(noMedia?hidden:"")+"</head>");
 return new Response(req.method==="HEAD"?null:raw,{headers:{...base,"Content-Type":"text/html; charset=utf-8","X-Diagnostic":mode,"X-Article-Count":String(count),
  "Content-Security-Policy":"default-src 'none'; script-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src "+(noMedia?"'none'":"'self' https://media.patrickroziel.com https://i.scdn.co https://encrypted-tbn0.gstatic.com") }});
}
export default {async fetch(req,env,ctx){
 const u=new URL(req.url);
 if(u.origin!==origin)return fail(404);
 if(u.pathname==="/diagnostic"&&req.method==="GET")return new Response(menu,{headers:{...base,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}});
 if(!u.searchParams.has("diag"))return lab.fetch(req,env,ctx);
 const mode=u.searchParams.get("diag");
 if(!route.test(u.pathname)||!modes.includes(mode)||!["GET","HEAD"].includes(req.method))return fail(404);
 if(req.headers.get("rsc")==="1")return new Response(null,{status:204,headers:base});
 try{
   if(["html","text"].includes(mode))return await immediate(req,u,env,mode);
   // A harmless query skips the windowCovers experiment, avoiding detached src attributes.
   const r=await lab.fetch(new Request(origin+u.pathname+"?diag="+mode,{method:req.method}),env,ctx);
   if(!r.ok||req.method==="HEAD"||!r.headers.get("content-type")?.startsWith("text/html"))return r;
   const code="<script>("+bootstrap.toString()+")("+JSON.stringify(mode)+");</script>";
   const rw=new HTMLRewriter().on("head",{element(e){e.prepend(code+(mode==="posters"?"":quiet)+(mode==="dry"?hidden:""),{html:true})}})
     .on('script[src="/sandbox-nav.js"]',{element(e){e.remove()}});
   if(mode!=="flat")rw.on("video",{element(e){e.removeAttribute("autoplay");e.removeAttribute("src");e.setAttribute("preload","none")}})
     .on('link[as="video"]',{element(e){e.remove()}});
   const result=rw.transform(r);
   for(const k of ["etag","content-length","last-modified"])result.headers.delete(k);
   result.headers.set("X-Diagnostic",mode);
   result.headers.set("Cache-Control","private, no-store");
   if(mode!=="flat")result.headers.append("Content-Security-Policy","media-src 'none'; frame-src 'none'; object-src 'none'"+(mode==="dry"?"; img-src 'none'":""));
   return result;
 }catch{return fail(503)}
}};
