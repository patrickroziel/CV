import type {EditorialStore,Versioned} from "./service";

// Server-side sandbox only. UUID partitions one test run from every other run.
export function remoteLabStore(run:string):EditorialStore{
 const token=process.env.LAB_EDITOR;
 if(!token||process.env.EDITORIAL_LAB!=="isolated"||!/^[a-f0-9-]{36}$/.test(run))throw Error("Lab disabled");
 async function send(key:string,body?:string){
   const url="https://patrickroziel-editorial-lab.patrickroziel.workers.dev/v1/"+run+"/store?key="+encodeURIComponent(key);
   const r=await fetch(url,{method:body?"PUT":"GET",body,redirect:"error",signal:AbortSignal.timeout(45000),headers:{authorization:"Bearer "+token,"content-type":"application/json"}});
   if(!r.ok)throw Error("Lab "+key.split("-")[0]+" HTTP "+r.status);
   return r.json();
 }
 return {
   read:<T>(key:string)=>send(key) as Promise<Versioned<T>|null>,
   write:async(key,value,etag)=>{await send(key,JSON.stringify({value,etag}))}
 };
}
