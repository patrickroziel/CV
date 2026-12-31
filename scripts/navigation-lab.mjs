import {recover,chunkPath} from "./cover-recovery.mjs";
// Laboratory only. No cookie, telemetry endpoint or data sent by the probe.
import site from "./continuity-safari-candidate.mjs";
const host="patrickroziel-safari-lab.patrickroziel.workers.dev";
const chunk=/^\/_next\/static\/chunks\/(?:turbopack-)?[a-zA-Z0-9_-]{12,64}\.(js|css)$/;
const route=/^\/(?:fr\/)?(?:notes|scope|lights|work)$/;
function navigate(){
 document.addEventListener("click",event=>{
   const a=event.target.closest?.("a[href]");
   if(!a||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||a.target||a.hasAttribute("download")||a.origin!==location.origin||a.pathname===location.pathname)return;
   event.preventDefault();event.stopImmediatePropagation();location.assign(a.href);
 },true);
}
function windowCovers(){
 if(!("IntersectionObserver" in window)||!("MutationObserver" in window))return;
 // Only full-size public R2 photos in fixed-ratio feed frames.
 // Leave the vault, video playback, responsive sizes and layout to the site.
 const selector='article img.object-cover[src^="/api/media/photo?src="]';
 const saved=new WeakMap();
 const restore=img=>{
   const attrs=saved.get(img);
   if(!attrs)return;
   saved.delete(img);
   if(img.hasAttribute("src")||img.hasAttribute("srcset"))return;
   if(attrs.set)img.setAttribute("srcset",attrs.set);
   img.setAttribute("src",attrs.src);
 };
 const io=new IntersectionObserver(rows=>{
   for(const {target:img,isIntersecting} of rows){
     if(!img.isConnected)continue;
     if(isIntersecting){restore(img);continue}
     if(!img.matches(selector)||img.closest("picture")||img.getBoundingClientRect().height<1)continue;
     saved.set(img,{src:img.getAttribute("src"),set:img.getAttribute("srcset")});
     img.removeAttribute("srcset");
     img.removeAttribute("src");
   }
 },{rootMargin:"1100px 0px"});
 const scan=(node,add)=>{
   if(node.nodeType!==1)return;
   const visit=img=>{
     if(add){if(img.matches(selector)||saved.has(img))io.observe(img)}
     else{io.unobserve(img);restore(img)}
   };
   if(node.tagName==="IMG")visit(node);
   node.querySelectorAll("img").forEach(visit);
 };
 const start=()=>{
   scan(document.body,true);
   new MutationObserver(list=>{
     for(const m of list){
       m.removedNodes.forEach(n=>scan(n,false));
       m.addedNodes.forEach(n=>scan(n,true));
     }
   }).observe(document.body,{childList:true,subtree:true});
 };
 addEventListener("load",start,{once:true});
}
function probe(){
 try{
   const key="lab.nav.2",now=()=>performance.timeOrigin+performance.now();
   if(location.hash==="#measure")sessionStorage.setItem(key,"[]");
   if(!sessionStorage.getItem(key))return;
   const pending=JSON.parse(sessionStorage.getItem(key+".click")||"null");
   sessionStorage.removeItem(key+".click");
   const allowed=/^\/(?:fr\/)?(?:notes|scope|work|lights)$/;
   let errors=0;
   addEventListener("error",e=>{if(e.message)errors++});
   document.addEventListener("click",e=>{
     const a=e.target.closest?.("a[href]");
     if(!a||a.origin!==location.origin||!allowed.test(a.pathname)||a.pathname===location.pathname)return;
     sessionStorage.setItem(key+".click",JSON.stringify([location.pathname,a.pathname,now()]));
   },true);
   if(!pending||pending[1]!==location.pathname)return;
   const [from,to,start]=pending;
   const inspect=()=>{
     if(!document.querySelector("main")?.getBoundingClientRect().height){
       if(now()-start<30000)requestAnimationFrame(inspect);
       return;
     }
     requestAnimationFrame(()=>requestAnimationFrame(()=>{
       const ms=n=>Math.round(n),visible=ms(now()-start);
       const record=()=>{
         const nav=performance.getEntriesByType("navigation")[0];
         const assets=performance.getEntriesByType("resource").filter(r=>r.name.includes("/_next/static/"));
         const rows=JSON.parse(sessionStorage.getItem(key)||"[]");
         rows.push({from,to,visible,requestStart:ms(performance.timeOrigin+nav.requestStart-start),ttfb:ms(nav.responseStart-nav.requestStart),dom:ms(performance.timeOrigin+nav.domContentLoadedEventEnd-start),chunks:assets.length,reused:assets.filter(r=>!r.transferSize&&r.decodedBodySize).length,errors});
         sessionStorage.setItem(key,JSON.stringify(rows.slice(-24)));
       };
       if(document.readyState==="loading")addEventListener("DOMContentLoaded",()=>setTimeout(record,0),{once:true});else record();
     }));
   };
   requestAnimationFrame(inspect);
 }catch{}
}
const script=f=>"("+f.toString()+")();";
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.origin!=="https://"+host||!["GET","HEAD"].includes(req.method))return new Response(null,{status:404});
 if(u.pathname==="/navigation-report")return new Response(`<!doctype html><meta name="viewport" content="width=device-width"><pre style="white-space:pre-wrap"></pre><script>document.querySelector("pre").textContent=JSON.parse(sessionStorage.getItem("lab.nav.2")||"[]").map(x=>JSON.stringify(x)).join("\\n")||"Aucune mesure"</script>`,{headers:{"Content-Type":"text/html;charset=utf-8","Cache-Control":"no-store","X-Robots-Tag":"noindex","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'"}});
 const r=await site.fetch(req,env);
 if(req.method==="GET"&&u.pathname===chunkPath&&!u.search&&!req.headers.has("range"))return recover(r);
 if(r.status!==200||u.search)return r;
 const type=r.headers.get("content-type")||"";
 const m=u.pathname.match(chunk);
 if(m&&(m[1]==="js"?/^(text|application)\/javascript\b/i:/^text\/css\b/i).test(type)){
   const h=new Headers(r.headers);
   h.set("Cache-Control","public, max-age=86400, immutable");
   return new Response(r.body,{headers:h});
 }
 if(req.method!=="GET"||!route.test(u.pathname)||!/^text\/html\b/i.test(type)||req.headers.has("rsc"))return r;
 const out=new HTMLRewriter().on("head",{element(e){e.prepend("<script>"+script(probe)+(/\/(notes|scope)$/.test(u.pathname)?script(windowCovers):"")+"</script>",{html:true})}})
 .on('head script[src="/sandbox-nav.js"]',{element(e){e.replace("<script>"+script(navigate)+"</script>",{html:true})}}).transform(r);
 for(const k of ["etag","content-length","last-modified"])out.headers.delete(k);
 return out;
}};
