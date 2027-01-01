// Serialized into both frozen Next documents and the live reader.
export function preferEditions(paths){
 if(window.__publicationLayout===location.pathname)return;
 const names={fr:"Français",en:"English",pl:"Polski",es:"Español"};
 const page=location.pathname;
 const links=new Map();
 function add(code,path){
   if(!Object.hasOwn(names,code)||!path)return;
   const u=new URL(path,location.origin);
   if([location.origin,"https://patrickroziel.com"].includes(u.origin)&&/^\/(?:fr\/|pl\/|es\/)?(?:notes|scope|lights)\/[a-z0-9-]+$/.test(u.pathname))links.set(code,u.pathname);
 }
 for(const [code,url] of Object.entries(paths))add(code,url);
 if(!Object.keys(paths).length&&!document.querySelector("main article h1.entry-title,main ol > li[id] span.normal-case.tracking-normal")){
   if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>preferEditions(paths),{once:true});
   return;
 }
 if(!links.size)for(const a of document.querySelectorAll('link[rel="alternate"][hreflang]'))add(a.hreflang,a.href);
 const current=[...links].find(([,url])=>url===page)?.[0];
 if(!current)return;
 window.__publicationLayout=page;
 const requested=new URL(location.href).searchParams.get("lang")?.split("-")[0];
 if(requested&&links.has(requested)&&requested!==current){location.replace(links.get(requested)+location.hash);return}
 // The existing translator skips descendants of data-no-translate.
 const root=document.documentElement;
 const protect=()=>{
   if(!requested||requested===current)root.setAttribute("data-no-translate","true");
 };
 protect();
 let timer=0, retries=0;
 function arrange(menu){
   const article=document.querySelector("main article[data-section-tone]");
   const title=article?.querySelector("h1.entry-title");
   const light=document.querySelector("main ol > li[id] span.normal-case.tracking-normal");
   const chapter=title?.closest(".chapter-title-row");
   const meta=(chapter||title)?.previousElementSibling;
   const scope=article?.querySelector('[id^="air-body-"] nav[aria-label="Scope"]');
   const comments=article?.querySelector('[id^="post-comments-"]');
   let row;
   function footer(source,text,anchor){
     const date=document.createElement(source.matches("time")?"time":"p");
     date.dataset.publicationDate="";
     date.className=source.matches("time")?source.parentElement.className:source.className;
     if(source.dateTime)date.dateTime=source.dateTime;
     date.textContent=text;
     date.style.cssText="display:block;text-align:right;margin-top:1rem;font-size:11px";
     anchor.before(date);
   }
   if(scope?.firstElementChild){
     row=document.createElement("div");
     scope.before(row);
     row.append(scope.firstElementChild);
     if(!scope.childElementCount)scope.style.display="none";
     const date=comments?.nextElementSibling;
     if(date?.matches("p.text-right")&&/^\d{4}-\d{2}-\d{2}$/.test(date.textContent.trim())){
       footer(date,date.textContent,comments);
       date.hidden=true;
     }
   }else if(light&&page.includes("/lights/")){
     row=light.parentElement;
     const actions=row.nextElementSibling;
     if(!actions)return;
     const end=actions.matches("p,.rich-html,blockquote,div:has(> p.font-serif)")?actions.nextElementSibling:actions;
     if(!end)return;
     footer(light,light.textContent,end);
     light.hidden=true;
   }else if(meta&&comments){
     const time=meta.querySelector(":scope > time");
     const parts=meta.matches("p")?meta.textContent.match(/^(.+?)\s*·\s*([^·]+)$/):null;
     const category=time?meta.firstElementChild?.textContent:parts?.[1];
     if(!category)return;
     row=document.createElement("div");
     row.className=meta.className;
     const label=document.createElement("span");
     label.textContent=category;
     row.append(label);
     meta.before(row);
     meta.style.display="none";
     footer(time||meta,time?.textContent||parts[2],chapter?comments.parentElement:comments);
     if(!chapter)title.style.marginTop="0.5rem";
   }else return;
   row.dataset.editionRow="";
   row.style.cssText="display:flex;align-items:center;justify-content:space-between;flex-wrap:nowrap;gap:6px;min-width:0";
   row.firstElementChild.style.cssText="min-width:0;overflow-wrap:anywhere";
   menu.style.cssText="display:inline-flex;flex:none;white-space:nowrap;margin:0;letter-spacing:normal";
   row.append(menu);
 }
 function sync(){
   if(location.pathname!==page){observer.disconnect();root.removeAttribute("data-no-translate");return}
   protect();
   const trigger=document.querySelector(".translation-trigger");
   if(!trigger)return;
   // Frozen documents already contain the trigger before React hydrates.
   if(!Object.keys(paths).length&&!Object.keys(trigger).some(k=>k.startsWith("__reactFiber"))){
     if(!timer&&retries++<120)timer=setTimeout(()=>{timer=0;sync()},250);
     return;
   }
   let menu=document.querySelector(".chapter-language-switch");
   if(menu?.dataset.direct)return;
   if(!menu){
     const title=document.querySelector("main article h1,main .entry-title,main h1:not(.sr-only)");
     const main=document.querySelector("main");
     if(!title&&!main)return;
     menu=document.createElement("nav");
     menu.className="chapter-language-switch inline-flex max-w-full items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.03] p-0.5 text-[11px] text-cyan-100/70";
     if(title)title.after(menu);else main.prepend(menu);
   }
   menu.dataset.direct="true";
   menu.setAttribute("translate","no");
   const codes=Object.keys(names).filter(l=>links.has(l));
   menu.setAttribute("aria-label",codes.map(l=>names[l]).join(" / "));
   menu.replaceChildren(...codes.map(l=>{
     const a=document.createElement("a");
     a.href=links.get(l);a.hreflang=a.lang=l;a.title=names[l];a.setAttribute("aria-label",names[l]);
     a.textContent=l.toUpperCase();
     a.className="rounded-full px-2 py-1 transition-colors focus-visible:outline focus-visible:outline-cyan-200 "+(l===current?"bg-cyan-100/15 font-semibold text-cyan-50":"hover:bg-white/10 hover:text-cyan-50");
     if(l===current)a.setAttribute("aria-current","page");
     return a;
   }));
   arrange(menu);
 }
 const observer=new MutationObserver(sync);
 observer.observe(document,{subtree:true,childList:true});
 sync();
 window.addEventListener("click",event=>{
   if(location.pathname!==page)return;
   const item=event.target.closest?.('.translation-menu [role="menuitem"]');
   if(!item)return;
   const code=Object.entries({fr:"🇫🇷",en:"🇺🇸",pl:"🇵🇱",es:"🇪🇸"}).find(([l,f])=>item.textContent.includes(f)||item.textContent.trim()===names[l])?.[0];
   if(!links.has(code))return;
   event.preventDefault();event.stopImmediatePropagation();location.assign(links.get(code));
 },true);
}

// Apply only to individual public documents. Listings and category pages keep
// their own navigation. The same client is embedded by the live V2 renderer.
export function withPublicationLayout(req,response){
 const url=new URL(req.url);
 if(req.method!=="GET"||req.headers.has("rsc")||req.headers.has("range")||
    response.status!==200||response.headers.has("x-publication-layout")||
    !/^text\/html\b/i.test(response.headers.get("content-type")||"")||
    !/^\/(?:fr\/|pl\/|es\/)?(?:notes|scope|lights)\/[a-z0-9-]+$/.test(url.pathname))return response;
 const script="<script>("+preferEditions.toString()+")({})</script>";
 const out=new HTMLRewriter().on("head",{element(e){e.append(script,{html:true})}}).transform(response);
 for(const key of ["etag","content-length","last-modified"])out.headers.delete(key);
 out.headers.set("x-publication-layout","category-editions-v1");
 return out;
}
