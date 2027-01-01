// Production candidate. Keep the approved SEO allowlist and vault in the request path.
import {withPublicationLayout} from "./edition-links.mjs";
import site from "./seo-continuity.mjs";
const chunk=/^\/_next\/static\/chunks\/(?:turbopack-)?[a-zA-Z0-9_-]{12,64}\.(js|css)$/;
const route=/^\/(?:fr\/)?(?:notes|scope|lights|work)$/;
function navigate(){
 document.addEventListener("click",event=>{
   const a=event.target.closest?.("a[href]");
   if(!a||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||a.target||a.hasAttribute("download")||a.origin!==location.origin||a.pathname===location.pathname)return;
   event.preventDefault();event.stopImmediatePropagation();location.assign(a.href);
 },true);
}
const inline="<script>("+navigate.toString()+")();</script>";
export default {async fetch(req,env){
 const u=new URL(req.url);
 const r=withPublicationLayout(req,await site.fetch(req,env));
 if(r.status!==200||u.search||req.headers.has("range"))return r;
 const type=r.headers.get("content-type")||"";
 const m=u.pathname.match(chunk);
 if(m&&(m[1]==="js"?/^(text|application)\/javascript\b/i:/^text\/css\b/i).test(type)){
   const h=new Headers(r.headers);
   h.set("Cache-Control","public, max-age=86400, immutable");
   return new Response(r.body,{headers:h});
 }
 if(req.method!=="GET"||!route.test(u.pathname)||!/^text\/html\b/i.test(type)||req.headers.has("rsc"))return r;
 const out=new HTMLRewriter()
 .on('head script[src="/sandbox-nav.js"]',{element(e){e.replace(inline,{html:true})}}).transform(r);
 for(const k of ["etag","content-length","last-modified"])out.headers.delete(k);
 return out;
}};
