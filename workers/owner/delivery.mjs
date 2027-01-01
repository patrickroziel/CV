// Service binding only. A preview publication alone never grants domain access.
const langs=["fr","en","pl","es"];
const headers={"cache-control":"private, no-store","x-robots-tag":"noindex","x-content-type-options":"nosniff","content-security-policy":"default-src 'none'; sandbox"};
const deny=(status=404)=>new Response(null,{status,headers});
export async function delivery(req,env,store){
 const u=new URL(req.url);
 if(u.origin!=="https://publication.internal"||req.method!=="GET"||u.search||(!env.DOMAIN_PUBLICATIONS&&env.OWNER_RELEASES!=="yes"))return deny();
 const media=u.pathname.match(/^\/api\/publications\/fr\/([a-f0-9-]{36})\/asset\/([\w-]{43})$/);
 if(media){
   if(env.OWNER_RELEASES!=="yes")return deny();
   const snap=await store.read("studio-active");
   const pub=snap?.value.docs[media[1]]?.published;
   if(!pub?.visible||!pub.domain||!pub.rich||!langs.every(l=>pub.pages[l]?.source===pub.versions[l]?.ref&&pub.versions[l]?.assets?.includes(media[2])))return deny();
   const file=(await store.read("studio-asset-"+media[2]))?.value;
   if(file?.id!==media[1]||!["image/jpeg","image/png","video/mp4"].includes(file.mime)||snap.etag!==(await store.read("studio-active"))?.etag)return deny();
   return new Response(Uint8Array.from(atob(file.data),c=>c.charCodeAt(0)),{headers:{...headers,"content-type":file.mime}});
 }
 const match=u.pathname.match(/^\/api\/publications\/(fr|en|pl|es)\/(index|[a-f0-9-]{36})(?:\/(\d+)\/(page|cover|card))?$/);
 if(!match)return deny();
 const [,lang,id,rev,kind]=match;
 const approved=new Set((env.DOMAIN_PUBLICATIONS||"").split(","));
 const snap=await store.read("studio-active");
 if(!snap)return deny();
 const entries=[],paths=new Set();
 const pick=(key,d)=>d.source&&!d.published?.domain?
  (key==="876e4e10-b8a7-4eaf-9d6c-3f9f0b20b36c"&&d.candidate&&String(d.candidate.revision)===env.CHAPTER_REVISION?d.candidate:null):d.published;
 for(const [key,d] of Object.entries(snap.value.docs)){
   const live=pick(key,d);
   const ownerReleased=env.OWNER_RELEASES==="yes"&&live?.domain===true;
   if((!ownerReleased&&!approved.has(key))||!live?.visible||!live.rich||!["scope","notes","lights"].includes(live.section))continue;
   if(!langs.every(l=>live.versions[l]?.ref&&live.pages[l]?.rich&&live.pages[l].source===live.versions[l].ref))continue;
   if(live.cover&&d.revoked?.includes(live.cover))return deny(503);
   const v=live.versions[lang],root="/api/publications/"+lang+"/"+key+"/"+live.revision;
   const alternates={};
   for(const l of langs){
     const slug=live.versions[l].slug;
     if(!slug||slug.length>160||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return deny(503);
     const path=(l==="en"?"":"/"+l)+"/"+live.section+"/"+slug;
     if(paths.has(path))return deny(503);
     paths.add(path);
     alternates[l]=path;
   }
   const row={ownerReleased,id:key,historical:!!d.source,lang,path:alternates[lang],alternates,section:live.section,revision:live.revision,title:v.title,slug:v.slug,page:root+"/page",card:live.cards?.[lang]?root+"/card":null,cover:live.cover||live.sourceCover?root+"/cover":null,media:v.media||[],video:!!v.coverVideo};
   entries.push({...row,visuals:v.visuals,byline:v.author,publishedAt:live.publishedAt,subtitle:v.subtitle,summary:v.summary,
     rubricId:v.rubricId,workId:v.workId,category:v.category,collection:v.collection,coverVideoUrl:v.coverVideoUrl,poster:v.poster});
 }
 entries.sort((a,b)=>(b.publishedAt||"").localeCompare(a.publishedAt||"")||a.id.localeCompare(b.id));
 const stable=async()=>snap.etag===(await store.read("studio-active"))?.etag;
 if(id==="index"&&!kind){
   if(!await stable())return deny(503);
   return Response.json({entries,lights:entries.filter(e=>e.section==="lights"||e.media.length||e.cover||e.video)},{headers});
 }
 const row=entries.find(x=>x.id===id);
 if(!row||String(row.revision)!==rev||!kind)return deny();
 const live=pick(id,snap.value.docs[id]);
 const key=kind==="page"?live.pages[lang].ref:kind==="card"?live.cards?.[lang]:live.cover;
 if(kind==="cover"&&!key&&live.sourceCover){
   if(!await stable())return deny(503);
   return new Response(null,{status:302,headers:{...headers,location:live.sourceCover}});
 }
 if(!key)return deny();
 if(kind==="card"&&live.sourceCover){
   const check=await fetch(live.sourceCover,{method:"HEAD",redirect:"manual"});
   if(!check.ok||!check.headers.get("content-type")?.startsWith("image/"))return deny();
 }
 const value=(await store.read(key))?.value;
 if(!value||!await stable())return deny(503);
 if(kind==="page")return Response.json({...row,html:value.html,author:value.author,...(row.ownerReleased&&value.readerBody?{readerBody:value.readerBody,readerNotes:value.readerNotes,readerMedia:value.readerMedia}:{})},{headers});
 if(!["image/jpeg","image/png"].includes(value.mime))return deny();
 return new Response(Uint8Array.from(atob(value.data),c=>c.charCodeAt(0)),{headers:{...headers,"content-type":value.mime}});
}
