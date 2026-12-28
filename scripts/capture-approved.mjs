import {readFile} from "node:fs/promises";
const origin="https://patrickroziel-media-sandbox.patrickroziel.workers.dev";
const raw=await readFile(".shadow/public.json","utf8");
const paths=[...new Set(raw.match(/\/api\/editorial\/assets\/[0-9a-f-]{36}\/[\w.-]+/g)||[])];
if(paths.length!==113)throw Error("Unexpected public asset count "+paths.length);
const auth=process.env.MEDIA_IMPORT_SECRET;
const post=async(path,body)=>fetch(origin+path,{method:"POST",headers:{authorization:"Bearer "+auth},body,redirect:"error",signal:AbortSignal.timeout(24000)});
const guard=await post("/guard");
if(!guard.ok)throw Error("Source revision unavailable "+guard.status);
const entries={};
const queue=paths.slice();
async function capture(){
  while(queue.length){
    const path=queue.shift();
    const res=await post(path);
    if(!res.ok)throw Error("Anonymous asset capture failed "+res.status);
    const item=await res.json();
    if(!/^image\/(png|jpeg|webp|gif|avif)$|^application\/pdf$|^video\/(mp4|webm)$/.test(item.mime))throw Error("Unsupported type");
    entries[path]=item;
  }
}
await Promise.all([capture(),capture()]);
const ok=await post("/activate",JSON.stringify(entries));
if(ok.status!==201)throw Error("Manifest activation failed");
for(const path of paths){
 const res=await fetch(origin+path,{method:"HEAD",redirect:"error"});
 if(!res.ok)throw Error("Isolated asset check failed "+res.status);
}
console.log("Verified anonymous assets",paths.length);
