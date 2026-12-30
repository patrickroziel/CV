import probe from "./probe.js";
import {delivery} from "./delivery.mjs";
const prefix="patrick-roziel/sandbox/v2-demo-20261230/versions/";
export default {async fetch(req,env,ctx){
 if(new URL(req.url).origin!=="https://publication.internal")return probe.fetch(req,env,ctx);
 const deny=()=>new Response(null,{status:404});
 if(req.method!=="GET")return deny();
 const last=async()=>{
   const r=await env.FIXTURES.list({prefix,limit:4});
   if(r.truncated||r.objects.some(o=>!/^([123])\.json$/.test(o.key.slice(prefix.length))))return null;
   return r.objects.at(-1);
 };
 const ref=await last();
 if(!ref)return deny();
 const o=await env.FIXTURES.get(ref.key);
 if(!o||o.etag!==ref.etag)return deny();
 const {docs,files}=await o.json();
 let first=true;
 const store={async read(k){
   if(k==="studio-active"){
     if(!first&&(await last())?.key!==ref.key)return null;
     first=false;return {value:{docs},etag:ref.etag};
   }
   if(!/^studio-(page|cover)-[a-zA-Z0-9_-]{43}$/.test(k)||!Object.hasOwn(files,k))return null;
   return {value:files[k]};
 }};
 return delivery(req,{DOMAIN_PUBLICATIONS:Object.keys(docs).join(",")},store);
}};
