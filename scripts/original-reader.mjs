import {seed} from "./reader-seed.mjs";
import {originals} from "./source-paths.mjs";
// Flight data must never interpret publication text as model references.
const literal=obj=>JSON.parse(JSON.stringify(obj,(_,v)=>typeof v==="string"&&v.startsWith("$")?"$"+v:v));
function start(stream,editions){
 document.documentElement.id="__next_error__"; // Next's createRoot path for non-hydrated HTML
 (globalThis["TURBOPACK"] || (globalThis["TURBOPACK"] = [])).push({"otherChunks":["static/chunks/26dv2ky7agios.js","static/chunks/0wt4bx7eya5il.js","static/chunks/23e6jep2anmtk.js"],"runtimeModuleIds":[94553]});;
 self.__next_f=[[0],[1,stream]];
 // Reuse the chapter switch layout, including the fourth approved edition.
 const chapter=new MutationObserver(()=>{
   const menu=document.querySelector(".chapter-language-switch");
   if(!menu||!document.querySelector(".translation-trigger"))return;
   chapter.disconnect();
   const template=menu.querySelector("a:not([aria-current])")?.cloneNode(false);
   if(!template)return;
   if(!menu.querySelector('[hreflang="es"]')){
     const es=template.cloneNode(false);es.hreflang=es.lang="es";es.title="Español";es.setAttribute("aria-label",es.title);es.textContent="ES";menu.append(es);
   }
   menu.setAttribute("aria-label","Français / English / Polski / Español");
   const active=menu.querySelector("[aria-current]")?.className;
   for(const a of menu.querySelectorAll("a[hreflang]")){
     if(!editions[a.hreflang])continue;
     a.href=editions[a.hreflang];
     if(a.pathname===location.pathname){a.setAttribute("aria-current","page");if(active)a.className=active}
     else{a.removeAttribute("aria-current");a.className=template.className}
   }
 });
 chapter.observe(document,{subtree:true,childList:true});
 document.addEventListener("click",event=>{
   const item=event.target.closest?.('.translation-menu [role="menuitem"]');
   if(item){
     const choice=Object.entries({"🇫🇷":"fr","🇺🇸":"en","🇵🇱":"pl","🇪🇸":"es"}).find(([flag])=>item.textContent.includes(flag));
     if(choice){event.preventDefault();event.stopImmediatePropagation();location.assign(editions[choice[1]]);return}
   }
   const a=event.target.closest?.("a[href]");
   if(!a||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||a.target||a.hasAttribute("download")||a.origin!==location.origin||a.pathname===location.pathname)return;
   event.preventDefault();event.stopImmediatePropagation();location.assign(a.href);
 },true);
}
export function original(row,body,nonce){
 const d=structuredClone(seed.rows),lang=row.lang,scope=row.section==="scope",lights=row.section==="lights";
 const slug=row.path.split("/").pop();
 const locale=lang==="en"?"en-US":lang;
 d["0"].c=row.path.split("/");
 if(lang==="en")d["0"].t.t.c="$Q8";
 d["3"][0][1].s=lang;d["8"][0][1].s=row.section;d["9"][0][1].s.k=slug;
 const html=d["2"][3],provider=html.children[3].children[3];
 html.lang=lang;html["data-universe"]=scope?"air":lights?"lights":"medias";provider.value=locale;
 const names=Object.fromEntries(Object.entries(row.alternates).map(([k,v])=>[k,v.split("/").pop()]));
 provider.children[3].value={...originals,[row.id]:{section:row.section,...names}};
 const context=d["31"][3].children[3],data=context.initialData;
 context.initialLocale=data.ui.locale=lang==="fr"?"fr":"en";
 const fields=t=>({fr:t,en:t,[lang]:t});
 const prior=data.socialPosts.find(x=>x.id===row.id);
 const post=literal({...prior,id:row.id,visible:true,universe:scope?"air":"notes",title:fields(row.title),subtitle:fields(row.subtitle||""),
   category:row.category||prior?.category||(scope?"Parcours":"Essais"),description:fields(row.readerBody??body),date:prior?.date||row.publishedAt.slice(0,10),nativeEnglish:true,
   rubricId:row.rubricId,workId:row.workId,collectionId:row.collection,bookCoverUrl:scope&&row.cover?"https://patrickroziel.com"+row.cover:row.cover,coverVideoUrl:row.coverVideoUrl||null,
   tags:[],inlineMedia:row.readerMedia||[],explanatoryNotes:{fr:row.readerNotes||[],en:row.readerNotes||[],[lang]:row.readerNotes||[]}});
 const main=d.b[3];
 if(!lights)data.socialPosts=[post,...data.socialPosts.filter(p=>p.id!==row.id)];
 else{
   data.lightNotes=[literal({id:row.id,kind:row.coverVideoUrl?"video":row.cover?"image":"quote",text:body.replace(/<[^>]+>/g," ").trim()||row.title,date:post.date,postedAt:row.publishedAt,url:row.coverVideoUrl||row.cover,visible:true,ratio:"original"})];
   main.className="no-print relative z-10 min-h-screen pb-24 pt-24 sm:pt-28";
 }
 main.children=["$","$L28",null,lights?{focusId:row.id}:{id:row.id,initialPost:post,...(!scope?{polishAvailable:true}:{})}];
 const chunks=lights?["0njb3wn5_dfdu"]:scope?["0oyszsy67ypzu","28sfe8iag03aq","09etuvid8lixf","0fhd95o61f3q7","2d8x3mft327mo"]:["3dx7weze-d3dz","28sfe8iag03aq","09etuvid8lixf","0fhd95o61f3q7","2vdyr041n_oi6"];
 const files=chunks.map(n=>"/_next/static/chunks/"+n+".js");
 const mod=JSON.parse(d["28"].slice(1));
 mod[0]=lights?67444:scope?99470:34567;mod[2]=lights?"LightsFeed":scope?"AirArticle":"EntryReader";
 mod[1]=mod[1].slice(0,11).concat(files.map((file,i)=>{d[23+i]=file;return "$"+(23+i)}));
 d["28"]="I"+JSON.stringify(mod);
 d.a[0][1].d.r[3].children[1]=files.map((src,i)=>["$","script","script-"+i,{src,async:true}]);
 d["14"]=[["$","title","0",{children:literal(row.title+" | Patrick Roziel")}],["$","link","1",{rel:"canonical",href:"https://patrickroziel.com"+row.path}]];
 const meta=(type,key,content)=>["$","meta",key,{[type]:key,content:literal(content)}];
 const canonical="https://patrickroziel.com"+row.path;
 d["14"].push(meta("name","description",row.summary||""),meta("property","og:title",row.title),meta("property","og:url",canonical),meta("property","og:type","article"));
 if(row.card){
   const image="https://patrickroziel.com"+row.card;
   d["14"].push(meta("property","og:image",image),meta("name","twitter:card","summary_large_image"),meta("name","twitter:image",image));
 }
 for(const [code,path] of Object.entries(row.alternates))d["14"].push(["$","link",code,{rel:"alternate",hrefLang:code,href:"https://patrickroziel.com"+path}]);
 const flight="7:X\n"+Object.entries(d).sort(([a],[b])=>parseInt(a,16)-parseInt(b,16)).map(([k,v])=>k+":"+(k==="7"||typeof v==="string"&&v.startsWith("I[")?v:JSON.stringify(v))+"\n").join("");
 const scripts=seed.scripts.flatMap(src=>src===seed.rows["23"]?files:["24","25","26","27"].some(k=>src===seed.rows[k])?[]:[src]);
 return '<script nonce="'+nonce+'">('+start.toString()+')('+JSON.stringify(flight).replaceAll("<","\\u003c")+','+JSON.stringify(row.alternates)+')</script>'+scripts.map(src=>'<script async src="'+src+'"></script>').join("");
}
