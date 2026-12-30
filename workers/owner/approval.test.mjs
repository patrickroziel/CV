import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {seal,sha256,unseal} from "./crypto.mjs";
import worker from "./index.mjs";
process.env.EDITORIAL_CRYPTO_KEY=randomBytes(32).toString("base64");
const base="https://patrickroziel-owner.patrickroziel.workers.dev";
const prefix="patrick-roziel/sandbox/owner-v1/", id=crypto.randomUUID();
const url=base+"/studio?id="+id, data=new Map(), token=crypto.randomUUID();
const seed=(key,value)=>data.set(prefix+key,seal(value,prefix+key));
seed("session-"+sha256(token),{id:307225840,expires:Date.now()+60000});
seed("studio-active",{docs:{[id]:{revision:4,versions:{fr:{ref:"studio-edition-test",title:"Test"}}}}});
seed("studio-edition-test",{title:"Test",body:"Essai"});
const env={AUTH:{get:async k=>data.has(k)?{etag:"v1",json:async()=>data.get(k)}:null,
 put:async(k,v,o)=>{assert.ok(data.has(k)?o.onlyIf.etagMatches==="v1":o.onlyIf.etagDoesNotMatch==="*");data.set(k,JSON.parse(v));return {}}}};
const headers={cookie:"__Host-owner="+token,accept:"text/html"};
const page=await worker.fetch(new Request(url,{headers}),env);
assert.equal(page.status,200);
assert.equal(page.headers.get("referrer-policy"),"strict-origin");
const markup=await page.text();
assert.ok(markup.includes('value="approveFr"'));
const csrf=markup.match(/name="csrf" value="([^"]+)"/)[1];
async function post(origin,nonce=csrf,cookie=headers.cookie,sized=true){
 const body=new FormData();
 for(const [k,v] of Object.entries({action:"approveFr",csrf:nonce,revision:"4"}))body.set(k,v);
 const r=new Request(url,{method:"POST",body,headers:{...headers,cookie,...(origin?{origin}:{})}});
 if(sized)r.headers.set("content-length",String((await r.clone().arrayBuffer()).byteLength));
 return (await worker.fetch(r,env)).status;
}
for(const origin of ["null","","https://example.org","https://chatgpt.com"])assert.equal(await post(origin),403);
assert.equal(await post(base,"bad"),403);
assert.equal(await post(base,csrf,""),404);
assert.equal(data.size,3);
assert.equal(await post(base,csrf,headers.cookie,false),303);
const key=prefix+"studio-active",doc=unseal(data.get(key),key).docs[id];
assert.equal(doc.approvedFr,doc.versions.fr.ref);
assert.equal(doc.revision,5);
assert.ok(doc.previous&&!doc.visible&&!doc.published);
assert.equal(await post(base),409);
console.log("Studio approval, private snapshot, origin, CSRF, session, replay OK");
