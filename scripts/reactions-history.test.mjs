import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {seal,unseal} from "../workers/owner/crypto.mjs";
import {context,fingerprint} from "./reactions-preflight.mjs";
import {prepareHistory} from "./reactions-history.mjs";
process.env.EDITORIAL_CRYPTO_KEY=randomBytes(32).toString("base64");
const data={revision:8,likes:[{postId:"other",hash:"a".repeat(64)}],recent:[],comments:["pending","approved","rejected"].map((status,i)=>({status,id:String(i),postId:"test",name:"private",body:"fixture",createdAt:new Date().toISOString()}))};
const source=seal(data,context);
const result=prepareHistory(source,new Set(["test"]),fingerprint(source));
assert.deepEqual(result.counts,{revision:8,likes:1,comments:3,unmatched:1});
for(const [k,v] of result.objects){
 assert.equal(v.encrypted,"pr-aes256gcm-v1");
 if(k.endsWith("/private"))assert.deepEqual(unseal(v,k),data);
}
assert.throws(()=>prepareHistory(source,new Set()));
data.comments.push(data.comments[0]);
const duplicate=seal(data,context);
assert.throws(()=>prepareHistory(duplicate,new Set(),fingerprint(duplicate)));
console.log("Encrypted history staging OK");
