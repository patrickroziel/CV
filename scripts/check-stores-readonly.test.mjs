import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {seal,sha256} from "../workers/owner/crypto.mjs";
import {inspect} from "./check-stores-readonly.mjs";
const key=randomBytes(32);
process.env.EDITORIAL_CRYPTO_KEY=key.toString("base64");
const current="patrick-roziel/stores/reactions.json",data=new Map(),archives=[];
const raw=JSON.stringify({comments:[],likes:[],revision:12});
for(let i=0;i<3;i++){
 const id=crypto.randomUUID(),path="patrick-roziel/backups/editorial-security/"+id+".json";
 archives.push(path);
 data.set(path,JSON.stringify(seal({id,records:[{key:current,raw,sha256:sha256(raw)}]},path)));
}
data.set(current,JSON.stringify(seal(JSON.parse(raw),current)));
const get=k=>data.get(k);
const ok=await inspect(key,archives,get);
assert.ok(ok.archives.every(x=>x.valid&&x.hasReactions)&&ok.reactions.valid);
data.set(current,data.get(archives[0]));
assert.equal((await inspect(key,archives,get)).reactions.valid,false);
await assert.rejects(inspect(key,[current,...archives.slice(1)],get));
assert.equal(process.env.EDITORIAL_CRYPTO_KEY,key.toString("base64"));
console.log("Synthetic archives, context and read-only checks OK");
