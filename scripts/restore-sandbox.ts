import { restore, digest } from "./modular-v2";
import { writeFileSync } from "node:fs";
const revision="b4cf53e9290f6b236a74762ba3812ac02e57d2d8fff892c2e0a25db3a9d5f50e";
async function get(id:string){
 const key=process.env.SANDBOX_READER_KEY;
 if(!key||!(id==="manifest-"+revision||/^[0-9a-f]{64}$/.test(id)))throw Error("Invalid sandbox input");
 for(let attempt=0;attempt<3;attempt++){
   try{
     const res=await fetch("https://patrickroziel-build-reader.patrickroziel.workers.dev/"+id,{redirect:"error",headers:{Authorization:"Bearer "+key},signal:AbortSignal.timeout(20000)});
     if(!res.ok)throw Error("Sandbox reader HTTP "+res.status);
     return await res.text();
   }catch(e){if(attempt===2)throw e;await new Promise(r=>setTimeout(r,500*(attempt+1)))}
 }
 throw Error("Input unavailable");
}
async function run(){
 const m=JSON.parse(await get("manifest-"+revision));
 const entries=Object.entries(m.entries as Record<string,string>);
 if(m.revision!==revision||entries.length!==342)throw Error("Unapproved manifest");
 const queue=[...new Set(entries.map(([,id])=>id))];
 const objects=new Map<string,string>();
 async function read(){
   for(let id=queue.pop();id;id=queue.pop()){
     const json=await get(id);
     if(digest(json)!==id)throw Error("R2 integrity check failed");
     objects.set(id,json);
   }
 }
 await Promise.all(Array.from({length:6},read));
 const files=new Map(entries.map(([name,id])=>[name,objects.get(id)!]));
 const data=restore(files);
 if(data.socialPosts.length!==101)throw Error("Incomplete projection");
 writeFileSync(".shadow/public.json",JSON.stringify(data),{mode:0o600});
 console.log("Verified R2 release",revision,objects.size,entries.length);
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
