import {workspace} from "../workers/owner/workspace.mjs";
import {EditorialError} from "../workers/owner/config.mjs";
import {sha256} from "../workers/owner/crypto.mjs";
// Isolated R2 test tenant. No production bindings or external fetch.
const root="patrick-roziel/sandbox/editorial-lab-v1/";
const enc=new TextEncoder(),dec=new TextDecoder();
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const head={"cache-control":"private, no-store","x-robots-tag":"noindex","x-content-type-options":"nosniff"};
const reply=(value,status=200)=>Response.json(value,{status,headers:head});
const deny=()=>reply({},404);
const languages=["fr","en","pl","es"];
const valid=(s,n)=>typeof s==="string"&&s.trim().length>0&&s.length<=n;
async function lab(request,env){
 const url=new URL(request.url),studio=url.pathname.match(/^\/studio-test\/([a-f0-9-]{36})(\/studio|\/preview(?:\/[a-f0-9-]{36})?)$/);
 const m=new URL(request.url).pathname.match(/^\/v1\/([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})\/(edit|view|index|lights|asset|interactions|moderation|store|cover-a|cover-b|catalog)$/);
 if(!studio&&(!m||request.headers.has("origin")))return deny();
 const [,id,op]=studio||m;
 const reader=studio?op!=="/studio":["view","index","lights","asset","interactions","cover-a","cover-b","catalog"].includes(op);
 const token=reader?env.READER:env.EDITOR;
 if(!token||request.headers.get("authorization")!=="Bearer "+token)return deny();
 const key=await crypto.subtle.importKey("raw",bytes(env.KEY),"AES-GCM",false,["encrypt","decrypt"]);
 const prefix=root+(studio?"studio-test/":"")+id+"/";
 async function put(name,value,etag){
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const c=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(prefix+name)},key,enc.encode(JSON.stringify(value)));
   const data=new Uint8Array(12+c.byteLength);data.set(iv);data.set(new Uint8Array(c),12);
   return env.LAB.put(prefix+name,data,{onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:"*"}});
 }
 async function get(name){
   const obj=await env.LAB.get(prefix+name);
   if(!obj)return null;
   const data=new Uint8Array(await obj.arrayBuffer());
   const raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:data.slice(0,12),additionalData:enc.encode(prefix+name)},key,data.slice(12));
   return {etag:obj.etag,value:JSON.parse(dec.decode(raw))};
 }
 if(studio){
   const base="https://patrickroziel-editorial-lab.patrickroziel.workers.dev";
   if(url.origin!==base||!["GET","POST"].includes(request.method))return deny();
   url.pathname=op;
   const store={read:get,async write(k,v,e){if(!await put(k,v,e))throw new EditorialError("conflict","conflict",409)}};
   const read=name=>request.headers.get("cookie")?.split(/;\s*/).find(x=>x.startsWith("__Host-"+name+"="))?.split("=")[1]||"";
   const cookie=(k,v)=>({"set-cookie":"__Host-"+k+"="+v+"; Secure; HttpOnly; SameSite=Lax; Path=/"});
   const esc=s=>s.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
   const html=(body,h)=>new Response(body,{headers:{...head,...h,"content-type":"text/html; charset=utf-8"}});
   const go=location=>new Response(null,{status:303,headers:{...head,location}});
   try{return await workspace({store,esc,html,go,head:{...head,"content-security-policy":"default-src 'none'"},base,admin:async()=>!reader,sessionKey:sha256(token+":"+id),read,cookie}).route(request,url)}
   catch(e){if(e instanceof EditorialError)return reply({},e.status);throw e}
 }
 if(op==="catalog"||op.startsWith("cover-")){
   if(request.method!=="GET")return deny();
   const source=await get("private/portfolio");
   const post=source?.value.data.socialPosts.find(x=>x.id===id);
   if(!post||post.visible!==true||post.contentHidden||post.private||post.draft||post.status&&post.status!=="published")return deny();
   let response;
   if(op==="catalog"){
     const manifest=(await get("private/shadow-current"))?.value;
     if(!manifest||manifest.revision!==source.value.revision)return deny();
     const index=await get("private/shadow-object-"+manifest.entries["notes/index"]);
     const row=JSON.parse(index.value).find(x=>x.id===id);
     if(!row)return deny();
     response=reply({revision:manifest.revision,id:row.id,title:row.title});
   }else{
     if(post.bookCoverUrl!==request.url)return deny();
     const img=await get("private/"+op);
     if(!img?.value?.startsWith("iVBORw0KGgo"))return deny();
     response=new Response(bytes(img.value),{headers:{...head,"content-type":"image/png","content-security-policy":"sandbox"}});
   }
   if((await env.LAB.head(prefix+"private/portfolio"))?.etag!==source.etag)return deny();
   return response;
 }
 if(op==="store"){
   const name=new URL(request.url).searchParams.get("key");
   if(!/^(cover-[ab]|portfolio|editorial-(plan|backup)-[a-f0-9-]{36}|shadow-(current|(?:manifest|object)-[a-f0-9]{64}))$/.test(name||""))return deny();
   const k="private/"+name;
   if(request.method==="GET")return reply(await get(k));
   if(request.method!=="PUT"||Number(request.headers.get("content-length")||Infinity)>256000||request.headers.get("content-type")!=="application/json")return deny();
   const {value,etag}=await request.json();
   if(etag!==null&&(!valid(etag,128)||!["portfolio","shadow-current"].includes(name)))return deny();
   if(!await put(k,value,etag))return reply({conflict:true},409);
   return reply({saved:true});
 }
 const latest=await get("current");
 const s=latest?.value??{revision:0,langs:{},visible:false,likes:[],comments:[]};
 const rev=s.revision;
 const visitor=request.headers.get("cookie")?.match(/(?:^|; )__Host-lab=([a-f0-9]{64})(?:;|$)/)?.[1];
 const secret=visitor||Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");
 const fingerprint=op==="interactions"?Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(id+":"+secret))),n=>n.toString(16).padStart(2,"0")).join(""):"";
 function respond(data){
   const response=reply(data);
   if(op==="interactions"&&!visitor)response.headers.set("set-cookie","__Host-lab="+secret+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400");
   return response;
 }
 if(reader&&!s.visible)return deny();
 if(request.method==="GET"){
   if(!latest)return deny();
   let data;
   if(op==="asset"){
     if(!s.asset)return deny();
     const image=await get(s.asset);
     if(!image||(await env.LAB.head(prefix+"current"))?.etag!==latest.etag)return deny();
     return new Response(bytes(image.value),{headers:{...head,"content-type":"image/png","content-security-policy":"sandbox"}});
   }
   if(op==="edit")data={langs:s.langs,asset:s.asset,visible:s.visible};
   if(op==="index"||op==="lights")data=(await get(s[op])).value;
   if(op==="view"){
     const lang=new URL(request.url).searchParams.get("lang");
     if(!languages.includes(lang)||!s.langs[lang])return deny();
     data=(await get(s.langs[lang])).value;
   }
   if(op==="moderation")data=s.comments.map(({id,text,state,at})=>({id,text,state,at}));
   if(op==="interactions")data={likes:s.likes.length,liked:s.likes.includes(fingerprint),comments:s.comments.filter(x=>x.state==="approved").map(x=>x.text)};
   if((await env.LAB.head(prefix+"current"))?.etag!==latest.etag)return deny();
   return respond({id,revision:rev,data});
 }
 if(request.method!=="POST"||!["edit","interactions","moderation"].includes(op)||request.headers.get("content-type")!=="application/json"||Number(request.headers.get("content-length")||Infinity)>32768)return deny();
 const b=await request.json();
 if(b.revision!==rev)return reply({conflict:true},409);
 if(!rev&&(op!=="edit"||b.action!=="create"))return deny();
 const changed=[];
 async function save(kind,value){
   const name=kind+"-"+crypto.randomUUID();
   if(!await put(name,value))throw Error();
   changed.push(kind);return name;
 }
 if(op==="edit"){
   if(b.action==="create"&&!rev||b.action==="update"||b.action==="translate"){
     if(!languages.includes(b.lang)||!valid(b.title,160)||!valid(b.text,4096))return deny();
     s.langs[b.lang]=await save(b.lang,{title:b.title,text:b.text});
   }else if(b.action==="media"){
     if(!valid(b.png,24000)||!b.png.startsWith("iVBORw0KGgo")||bytes(b.png).length<50)return deny();
     s.asset=await save("asset",b.png);
   }else if(b.action==="publish"&&s.langs.fr)s.visible=true;
   else if(b.action==="withdraw")s.visible=false;
   else if(b.action==="restore"&&s.previous){
     const prior=(await get(s.previous)).value;
     s.langs=prior.langs;s.asset=prior.asset;s.visible=prior.visible;
   }else return deny();
   const old=latest? (await get(latest.value.history)).value:null;
   if(!old||old.visible!==s.visible||JSON.stringify(old.langs)!==JSON.stringify(s.langs))
     s.index=await save("index",s.visible?[{id,languages:Object.keys(s.langs),modules:s.langs}]:[]);
   if(!old||old.visible!==s.visible||old.asset!==s.asset)
     s.lights=await save("lights",s.visible&&s.asset?[{id,src:"/v1/"+id+"/asset"}]:[]);
 }else if(op==="interactions"){
   if(b.action==="like"&&typeof b.liked==="boolean"){
     const set=new Set(s.likes);
     if(b.liked)set.add(fingerprint);else set.delete(fingerprint);
     if(set.size>250)return deny();
     s.likes=[...set];
   }
   else if(b.action==="comment"&&valid(b.text,800)&&s.comments.length<30){
     if(s.comments.filter(x=>x.visitor===fingerprint&&x.at>Date.now()-3600000).length>=5)return reply({},429);
     s.comments.push({id:crypto.randomUUID(),text:b.text,state:"pending",visitor:fingerprint,at:Date.now()});
   }
   else return deny();
 }else{
   const row=s.comments.find(x=>x.id===b.id);
   if(!row||!["approved","rejected"].includes(b.state))return deny();
   row.state=b.state;
 }
 s.previous=s.history??null;
 s.revision=rev+1;
 s.history=await save("revision",s);
 if(!await put("current",s,latest?.etag))return reply({conflict:true},409);
 return respond({revision:s.revision,changed});
}
export default {async fetch(r,e){try{return await lab(r,e)}catch{return reply({},503)}}};
