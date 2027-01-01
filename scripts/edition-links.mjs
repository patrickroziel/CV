// Serialized into both frozen Next documents and the live reader.
export function preferEditions(paths){
 const names={fr:"Français",en:"English",pl:"Polski",es:"Español"};
 const page=location.pathname;
 const links=new Map();
 function add(code,path){
   if(!Object.hasOwn(names,code)||!path)return;
   const u=new URL(path,location.origin);
   if([location.origin,"https://patrickroziel.com"].includes(u.origin)&&/^\/(?:fr\/|pl\/|es\/)?(?:notes|scope|lights)\/[a-z0-9-]+$/.test(u.pathname))links.set(code,u.pathname);
 }
 for(const [code,url] of Object.entries(paths))add(code,url);
 if(!links.size)for(const a of document.querySelectorAll('link[rel="alternate"][hreflang]'))add(a.hreflang,a.href);
 const current=[...links].find(([,url])=>url===page)?.[0];
 if(!current)return;
 const requested=new URL(location.href).searchParams.get("lang")?.split("-")[0];
 if(requested&&links.has(requested)&&requested!==current){location.replace(links.get(requested)+location.hash);return}
 // The existing translator skips descendants of data-no-translate.
 const root=document.documentElement;
 const protect=()=>{
   if(!requested||requested===current)root.setAttribute("data-no-translate","true");
 };
 protect();
 let timer=0, retries=0;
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
