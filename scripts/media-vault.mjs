const etag='"e023eeb9bbe6150da1a9846821fb841e"';
const base="patrick-roziel/sandbox/approved-assets-v1/";
const pathPattern=/^\/api\/editorial\/assets\/([0-9a-f-]{36})\/([A-Za-z0-9_.-]{1,160})$/;
export async function active(){
 const response=await fetch("https://media.patrickroziel.com/patrick-roziel/stores/portfolio.json?check="+crypto.randomUUID(),{
   method:"HEAD",redirect:"manual",cf:{cacheTtl:0},headers:{"Cache-Control":"no-cache"}
 });
 return response.status===200 && response.headers.get("etag")===etag &&
   !response.headers.get("age") && !/hit|stale|updating/i.test(response.headers.get("cf-cache-status")||"");
}
export async function serveMedia(request,env){
 const deny=()=>new Response(null,{status:404,headers:{"Cache-Control":"private, no-store"}});
 try{
   const path=new URL(request.url).pathname;
   if(!pathPattern.test(path)||!env.MEDIA_SANDBOX_KEY||!await active())return deny();
   const manifest=await env.SHADOW.get(base+"active");
   if(!manifest)return deny();
   const data=await manifest.json();
   if(data.etag!==etag||!Object.hasOwn(data.entries,path))return deny();
   const {mime,id,iv}=data.entries[path];
   if(!/^[a-f0-9]{64}$/.test(id)||!/^image\/(png|jpeg|webp|gif|avif)$|^application\/pdf$|^video\/(mp4|webm)$/.test(mime))return deny();
   const blob=await env.SHADOW.get(base+id);
   if(!blob)return deny();
   const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
   const key=await crypto.subtle.importKey("raw",bytes(env.MEDIA_SANDBOX_KEY),"AES-GCM",false,["decrypt"]);
   const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes(iv),additionalData:new TextEncoder().encode(JSON.stringify([etag,path,mime]))},key,await blob.arrayBuffer());
   // A local veto can only narrow the original grants. Fail closed even on R2 errors.
   const [revoked,latest]=await Promise.all([env.SHADOW.head(base+"revoked/"+id),env.SHADOW.head(base+"active")]);
   if(revoked||!latest||latest.etag!==manifest.etag)return deny();
   return new Response(request.method==="HEAD"?null:plain,{headers:{
     "Content-Type":mime,"Content-Length":String(plain.byteLength),"Cache-Control":"private, no-store",
     "Content-Security-Policy":"default-src 'none'; sandbox","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex",
     "Content-Disposition":mime==="application/pdf"?"attachment":"inline"
   }});
 }catch{return deny()}
}
export default {
 async fetch(req,env){
   if(req.method==="GET"&&new URL(req.url).pathname==="/ready")return Response.json({ready:await active().catch(()=>false)},{headers:{"Cache-Control":"no-store"}});
   if(req.method==="GET"||req.method==="HEAD")return serveMedia(req,env);
   const result=(status,code)=>Response.json({code},{status});
   if(req.method!=="POST"||!env.IMPORT_SECRET||req.headers.get("authorization")!=="Bearer "+env.IMPORT_SECRET)return result(404,"denied");
   const path=new URL(req.url).pathname;
   if(path==="/guard")return (await active())?result(200,"ok"):result(409,"source revision unverified");
   if(path==="/activate"){
     const entries=await req.json();
     const paths=Object.keys(entries);
     if(paths.length!==113||paths.some(k=>!pathPattern.test(k))||!await active())return result(409,"unverified");
     const saved=await env.SHADOW.put(base+"active",JSON.stringify({entries,etag}),{onlyIf:{etagDoesNotMatch:"*"}});
     return saved?result(201,"published"):result(409,"already active");
   }
   if(!pathPattern.test(path)||!await active())return result(409,"unverified");
   const response=await fetch("https://patrickroziel.com"+path,{redirect:"manual",cf:{cacheTtl:0},signal:AbortSignal.timeout(18000)});
   const mime=response.headers.get("Content-Type")?.split(";")[0];
   if(response.status!==200||!mime||Number(response.headers.get("Content-Length"))>10000000)return result(409,"source unavailable");
   const data=await response.arrayBuffer();
   if(!data.byteLength||data.byteLength>10000000)return result(409,"size");
   const key=await crypto.subtle.importKey("raw",Uint8Array.from(atob(env.MEDIA_SANDBOX_KEY),x=>x.charCodeAt(0)),"AES-GCM",false,["encrypt"]);
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(JSON.stringify([etag,path,mime]))},key,data);
   const id=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",encrypted)),x=>x.toString(16).padStart(2,"0")).join("");
   await env.SHADOW.put(base+id,encrypted,{onlyIf:{etagDoesNotMatch:"*"}});
   return Response.json({mime,id,iv:btoa(String.fromCharCode(...iv))});
 }
};
