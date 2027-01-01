import {preferEditions} from "./edition-links.mjs";
import {preview,actions} from "./reader-preview.mjs";
const host="patrickroziel-reading-lab.patrickroziel.workers.dev",origin="https://patrickroziel.com";
const css=`@media(max-width: 900px) and (hover:none) {
  *,*::before,*::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;will-change:auto!important;animation-duration:0.01ms!important;animation-iteration-count:1!important;transition-duration:0.01ms!important}
  .wallpaper-kenburns,.air-wallpaper-breathe,.air-cloud,.air-sky-clouds,.orb-drift,.orb-drift-slow{animation:none!important;transform:none!important}
  html{scroll-behavior:auto!important}
}`;
export default {async fetch(req,env){
 const reply=await actions(req,env);if(reply)return reply; const u=new URL(req.url);
 if(u.hostname!==host||!["GET","HEAD"].includes(req.method))return new Response(null,{status:404});
 const candidate=await preview(req,env);if(candidate)return candidate;
 const target=new URL(u.pathname+u.search,origin);
 if(target.origin!==origin)return new Response(null,{status:404});
 const r=await env.PUBLIC.fetch(new Request(target,{method:req.method,headers:req.headers,redirect:"manual"}));
 const h=new Headers(r.headers);
 h.set("x-robots-tag","noindex, nofollow");
 h.delete("set-cookie");
 if(h.has("location")){const loc=new URL(h.get("location"),target);if(loc.origin===origin)h.set("location",u.origin+loc.pathname+loc.search+loc.hash);}
 if(req.method==="HEAD"||r.status!==200||!/^text\/html\b/i.test(h.get("content-type")||""))return new Response(req.method==="HEAD"?null:r.body,{status:r.status,headers:h});
 h.delete("content-length");h.delete("etag");h.delete("content-encoding");h.set("cache-control","private, no-store");h.set("x-mobile-composition-test","1");
 return new HTMLRewriter().on("head",{element(e){if(/^\/(?:fr\/|pl\/|es\/)?(?:notes|scope|lights)\/[a-z0-9-]+$/.test(u.pathname))e.append("<script>("+preferEditions.toString()+")({})</script>",{html:true});e.append("<style>"+css+"</style>",{html:true})}}).transform(new Response(r.body,{status:200,headers:h}));
}};
