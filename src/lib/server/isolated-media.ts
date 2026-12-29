import {createHash} from "node:crypto";
import type {EditorialStore} from "./editorial/service";

const hash=(v:string)=>createHash("sha256").update(v).digest("hex");
type GrantSet={revision:number;source:string;allowed:string[];revoked:string[]};
const id=(path:string)=>{
 if(!/^\/api\/editorial\/assets\/[0-9a-f-]{36}\/[\w.-]{1,160}$/.test(path))throw Error("Invalid media path");
 return hash(path);
};
// Isolated writer only. Both inputs must be derived by trusted server code.
// References can narrow explicit approvals. A missing grant cannot restore a past veto.
export async function syncMedia(store:EditorialStore,source:string,revision:number,approved:Iterable<string>,references:Iterable<string>){
 const before=await store.read<GrantSet>("shadow-current");
 if(before&&(!Array.isArray(before.value.allowed)||!Array.isArray(before.value.revoked)))throw Error("Wrong partition");
 if(!source||!Number.isSafeInteger(revision)||revision<1||(before&&before.value.revision>=revision))throw Error("Stale generation");
 const refs=new Set(Array.from(references,id)),prior=new Set(before?.value.allowed??[]);
 const revoked=new Set(before?.value.revoked??[]);
 const valid=new Set(Array.from(approved,id));
 for(const key of prior)if(!valid.has(key)||!refs.has(key))revoked.add(key);
 const allowed=[...valid].filter(k=>refs.has(k)&&!revoked.has(k)).sort();
 const next={revision,source,allowed,revoked:[...revoked].sort()};
 const name="shadow-manifest-"+hash(JSON.stringify(next));
 try{await store.write(name,next,null)}catch(e){
   if(JSON.stringify((await store.read(name))?.value)!==JSON.stringify(next))throw e;
 }
 const current=await store.read<{revision:number}>("portfolio");
 if(current?.etag!==source||current.value.revision!==revision)throw Error("Source changed");
 await store.write("shadow-current",next,before?.etag??null);
 return next;
}
// Additional veto only. Original vault, explicit blocks and source checks remain mandatory.
export async function availableMedia(store:EditorialStore,paths:string[]){
 const source=await store.read<{revision:number}>("portfolio");
 const current=await store.read<GrantSet>("shadow-current");
 if(!source||!current||source.etag!==current.value.source||source.value.revision!==current.value.revision)return [];
 const approved=new Set(current.value.allowed),blocked=new Set(current.value.revoked);
 const result=paths.filter(path=>approved.has(id(path))&&!blocked.has(id(path)));
 if((await store.read("shadow-current"))?.etag!==current.etag||(await store.read("portfolio"))?.etag!==source.etag)return [];
 return result;
}
