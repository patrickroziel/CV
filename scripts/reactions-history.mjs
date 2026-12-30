import {baseline,context,fingerprint} from "./reactions-preflight.mjs";
import {seal,unseal} from "../workers/owner/crypto.mjs";

// Offline conversion only. The caller must independently verify the source revision
// and approved public IDs before any future import. Never return plaintext records.
export function prepareHistory(envelope,publicIds,expected=baseline){
 if(fingerprint(envelope)!==expected)throw Error("Source changed");
 const data=unseal(envelope,context);
 const valid=value=>{if(!value)throw Error("Reconciliation required")};
 valid(Number.isSafeInteger(data.revision)&&data.revision>=0&&Array.isArray(data.likes)&&Array.isArray(data.comments)&&Array.isArray(data.recent));
 const groups=new Map(),likes=new Set(),comments=new Set();
 const group=id=>{
   valid(typeof id==="string"&&/^[a-zA-Z0-9_-]{1,120}$/.test(id));
   if(!groups.has(id))groups.set(id,{likes:[],comments:[]});
   return groups.get(id);
 };
 for(const row of data.likes){
   const key=row.postId+":"+row.hash;
   valid(typeof row.hash==="string"&&/^[a-f0-9]{64}$/.test(row.hash)&&!likes.has(key));
   likes.add(key);group(row.postId).likes.push(row);
 }
 for(const row of data.comments){
   valid(typeof row.id==="string"&&row.id&&!comments.has(row.id)&&["approved","rejected","pending"].includes(row.status));
   valid([row.name,row.body,row.createdAt].every(s=>typeof s==="string")&&Number.isFinite(Date.parse(row.createdAt)));
   comments.add(row.id);group(row.postId).comments.push(row);
 }
 const objects=new Map();
 let unmatched=0;
 for(const [id,rows] of groups){
   if(!publicIds.has(id))unmatched++;
   const key="patrick-roziel/sandbox/history-v1/"+expected+"/posts/"+id;
   objects.set(key,seal({revision:data.revision,...rows},key));
 }
 const root="patrick-roziel/sandbox/history-v1/"+expected+"/private";
 objects.set(root,seal(data,root));
 return {objects,counts:{revision:data.revision,likes:likes.size,comments:comments.size,unmatched}};
}
