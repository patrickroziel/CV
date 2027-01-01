// Domain requires an explicit owner release. Replaced by usePublicationStream on a fresh build.
// Hooks run after hydration. The original seed and DOM stay intact on feed failure.
function useFeed(React,seed,section){
 const [rows,set]=React.useState(null);
 React.useEffect(()=>{
   const lang=document.documentElement.lang.split("-")[0];
   if(!["fr","en","es","pl"].includes(lang))return;
   const ctrl=new AbortController();
   const load=async()=>{
     const links=new Map(),posts=[],ids=new Set(),existing=new Map(seed.map(p=>[p.id,p]));
     let generation;
     for(let i=0;i<7;i++){
       const r=await fetch("/api/publications/"+lang+"/feed/"+section+"/"+i,{signal:ctrl.signal,credentials:"omit",redirect:"error",cache:"no-store"});
       if(!r.ok)return;
       const part=await r.json();
       if(part.lang!==lang||part.section!==section||!part.generation||part.items.length>24||
          (i&&generation!==part.generation))return;
       generation=part.generation;
       for(const row of part.items){
         const {id,path,revision,cover}=row;
         if((section!=="lights"&&row.section!==section)||!["notes","scope","lights"].includes(row.section)||ids.has(id)||!/^[a-f0-9-]{36}$/.test(id)||row.lang!==lang||
            (location.origin==="https://patrickroziel.com"?row.ownerReleased!==true||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug):!/^v2-test-(fr|en|pl|es)-[0-9]+$/.test(row.slug))||
            path!==(lang==="en"?"":"/"+lang)+"/"+row.section+"/"+row.slug||
            (cover&&cover!=="/api/publications/"+lang+"/"+id+"/"+revision+"/cover"))return;
         if(section==="lights"){
           ids.add(id);
           const seen=new Set();
           const add=(key,kind,mediaUrl,text)=>{
             if(mediaUrl&&seen.has(mediaUrl))return;
             if(mediaUrl)seen.add(mediaUrl);
             const uid="v2-"+id+"-"+key;
             links.set("/lights/"+uid,path);
             links.set(path,path);
             posts.push({id:uid,kind,text,date:row.publishedAt.slice(0,10),postedAt:row.publishedAt,
               mediaUrl,thumb:kind==="image"?mediaUrl:null,embed:null,file:kind==="video",
               href:path,source:row.section,author:row.byline||"",quoteSource:"",sourceUrl:null,ownId:null,ratio:"original"});
           };
           if(row.section==="lights")add("quote","quote",null,row.summary||row.title);
           if(cover)add("cover","image",cover,row.title);
           const local=url=>typeof url==="string"&&(/^https:\/\/patrickroziel\.com\/api\/publications\/fr\/[a-f0-9-]{36}\/asset\/[\w-]{43}$/.test(url)||url.startsWith("https://media.patrickroziel.com/patrick-roziel/")&&new URL(url).pathname.startsWith("/patrick-roziel/"));
           if(local(row.coverVideoUrl))add("motion","video",row.coverVideoUrl,row.title);
           for(const m of row.visuals||[])if(local(m.url)&&["image","video"].includes(m.kind)&&/^[\w-]+$/.test(m.id))
             add("media-"+m.id,m.kind,m.url,m.caption||row.title);
           continue;
         }
         const universe=section==="notes"?"notes":"air";
         ids.add(id);
         links.set("/"+universe+"/"+id,path);
         posts.push({...(existing.get(id)||{}),id,universe,title:row.title,subtitle:row.subtitle,articleSubtitle:row.subtitle,
           date:row.publishedAt.slice(0,10),category:row.category||(universe==="air"?"Parcours":"Essais"),
           rubricId:row.rubricId,workId:row.workId,collectionId:row.collection||null,visible:true,
           order:-100000+posts.length,tags:existing.get(id)?.tags||[], 
           bookCoverUrl:cover?"https://patrickroziel.com"+cover:null,description:(row.summary||"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")});
       }
       if(part.next===null){
         if(!ctrl.signal.aborted){
           globalThis.__prPublicationLinks=links;
           set(posts);
         }
         return;
       }
       if(part.next!==i+1||part.items.length!==24)return;
     }
   };
   load().catch(()=>{});
   return ()=>ctrl.abort();
 },[section]);
 return React.useMemo(()=>rows?[...rows,...seed.filter(p=>!rows.some(r=>r.id===p.id))]:seed,[rows,seed]);
}
const replacements={
 "0njb3wn5_dfdu.js":["ea8b0f05d1ab6d16983af5940708b4e2573f733c88f3f9c6805ac225fc832466",
 'e=e??q;let Z="all"===g?Y:',"l","lights"],
 "08dxy3yzl5h7z.js":["9469e779c3e213a4252dee10f18b5630f5ac94fb360ae47eab7f18e5ff81e577",
 'let r=c(),o=u();return(0,t.jsx)(n.default,{...a,href:',
 'let r=c(),o=u();if(typeof e==="string"){const k=e.split(/[?#]/)[0],p=globalThis.__prPublicationLinks?.get(k);if(p)return(0,t.jsx)(n.default,{...a,href:p+e.slice(k.length),prefetch:false})}return(0,t.jsx)(n.default,{...a,href:'],
 "2ee3wfbv6hbkp.js":["7c8086567ca156b824e7617f44486d6d5cce6dcbf46ff3d652d29662b94e044e",
 'seedPosts:e=[],initialCategory:d="Livre"}){','o','notes'],
 "20sqvw5km9uvd.js":["59a9a6938b6d51ccadcd45e87ad4d92bb186a8a9d5f1b7840fffa6b78f438bf3",
 'seedPosts:e=[],navigationEntries:s=[],view:l}){','r','scope']
};
const root="/_next/static/chunks/";
export function selected(path){
 return path.startsWith(root)&&Object.hasOwn(replacements,path.slice(root.length));
}
export async function adapt(path,response){
 const [pin,from,to,section]=replacements[path.slice(root.length)];
 const raw=await response.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",raw)),b=>b.toString(16).padStart(2,"0")).join("");
 const js=new TextDecoder().decode(raw);
 if(pin!==digest||js.split(from).length!==2)return new Response(null,{status:409});
 // Turbopack resolves the module under the path declared in the frozen RSC.
 // Only the HTTP fetch is versioned. Register the original pinned chunk name.
 const key='"object"==typeof document?document.currentScript:void 0';
 if(js.split(key).length!==2)return new Response(null,{status:409});
 const registered=js.replace(key,'({getAttribute:k=>k==="src"?'+JSON.stringify(path)+':null})');
 if(section==="lights"){
   const count='B?"all"===e.id?B.total:B.counts[e.id]??0:';
   const share='shareUrl:`https://patrickroziel.com/lights/${encodeURIComponent(a.id)}#${encodeURIComponent(a.id)}`';
   if(registered.split(count).length!==3||registered.split(share).length!==2)return new Response(null,{status:409});
   const code=registered.replace(from,()=>'const addedLights=('+useFeed.toString()+')(l,[],"lights");Y=addedLights.concat(Y);'+from)
     .replaceAll(count,'B?"all"===e.id?B.total+addedLights.length:(B.counts[e.id]??0)+addedLights.filter(t=>t.kind===e.id).length:')
     .replace(share,()=> 'shareUrl:a.id.startsWith("v2-")&&a.href?location.origin+a.href:'+share.slice(9));
   return reply(code);
 }
 const injected=section?from+"e=("+useFeed.toString()+")("+to+",e,"+JSON.stringify(section)+");":to;
 return reply(registered.replace(from,()=>injected));
}
function reply(code){
 return new Response(code,{headers:{"content-type":"application/javascript","cache-control":"private,no-store","x-robots-tag":"noindex","x-content-type-options":"nosniff","x-staged-feed":"1"}});
}
export function attach(r){
 const out=new HTMLRewriter().on("script[src]",{element(el){
   const path=el.getAttribute("src");
   if(selected(path))el.setAttribute("src",path+"?v2=3");
 }}).transform(r);
 for(const k of ["etag","last-modified","content-length"])out.headers.delete(k);
 out.headers.set("x-staged-feed","1");
 return out;
}
