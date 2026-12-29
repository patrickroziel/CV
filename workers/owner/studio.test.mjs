import worker from "./index.mjs";
import {seal,sha256} from "./crypto.mjs";
import {randomBytes} from "node:crypto";
import assert from "node:assert/strict";
process.env.EDITORIAL_CRYPTO_KEY=randomBytes(32).toString("base64");
const objects=new Map();
const AUTH={get:k=>objects.get(k),put(k,v,{onlyIf:c}){
 if(c.etagMatches?objects.get(k)?.etag!==c.etagMatches:objects.has(k))return null;
 const o={etag:crypto.randomUUID(),json:()=>JSON.parse(v)};
 objects.set(k,o);return o;
}};
const key="patrick-roziel/sandbox/owner-v1/session-"+sha256("test");
AUTH.put(key,JSON.stringify(seal({id:307225840,expires:Date.now()+60000},key)),{onlyIf:{}});
const base="https://patrickroziel-owner.patrickroziel.workers.dev",owner="__Host-owner=test";
async function hit(path,status,cookie="",data){
 const body=data?new URLSearchParams(data):undefined;
 const r=await worker.fetch(new Request(base+path,{method:data?"POST":"GET",headers:{cookie,origin:base,...(data?{"content-length":String(body.toString().length)}:{})},body}),{AUTH});
 assert.equal(r.status,status,path);
 return r;
}
const get=async(path,cookie)=> (await hit(path,200,cookie)).text();
const field=(s,k)=>s.match(new RegExp('name="'+k+'" value="([^"]+)"'))[1];
await hit("/studio",303);
const csrf=field(await get("/studio",owner),"csrf");
const save={csrf,revision:0,action:"save",title:"Test",body:"<script>alert(1)</script>"};
await hit("/studio",403,owner,{...save,csrf:"bad"});
const path=(await hit("/studio",303,owner,save)).headers.get("location");
const pub="/preview/"+path.split("=")[1].split("&")[0];
await hit(pub,404);
await hit(path,409,owner,save);
await hit(path.replace("lang=fr","lang=es"),303,owner,{...save,revision:1,title:"Hola"});
await hit(path,303,owner,{csrf,revision:2,action:"publish"});
assert.match(await get(pub+"?lang=es"),/Hola/);
assert.match(await get("/preview"),/Test/);
for(let i=0;i<2;i++){
 const page=await hit(pub,200),visitor=page.headers.get("set-cookie").split(";")[0];
 const html=await page.text();
 assert.doesNotMatch(html,/<script>/);
 const token=field(html,"token");
 await hit(pub,303,visitor,{token,revision:3,action:"like"});
 await hit(pub,303,visitor,{token,revision:3,action:"comment",body:"secret"+i});
}
assert.match(await get(pub),/J’aime · 2/);
assert.doesNotMatch(await get(pub),/secret/);
const admin=await get(path,owner);
await hit(path,303,owner,{csrf,action:"moderate",comment:field(admin,"comment"),version:field(admin,"version"),decision:"approved"});
assert.match(await get(pub),/secret0/);
assert.doesNotMatch(await get(pub),/secret1/);
await hit(path,303,owner,{csrf,revision:3,action:"withdraw"});
await hit(pub,404);
await hit(path,303,owner,{csrf,revision:4,action:"restore"});
await hit(pub,404);
console.log("Studio OK");

process.env.EDITORIAL_BASE_URL=base;
const config="patrick-roziel/sandbox/owner-v1/editorial-github-owner";
AUTH.put(config,JSON.stringify(seal({clientId:"fixture"},config)),{onlyIf:{}});
const oauth="/api/editorial/oauth/",redirect_uri="https://chatgpt.com/connector_platform_oauth_redirect";
async function json(path,data,bearer,status=200){
 const payload=JSON.stringify(data);
 const r=await worker.fetch(new Request(base+path,{method:"POST",headers:{"content-type":"application/json","content-length":String(Buffer.byteLength(payload)),authorization:"Bearer "+bearer},body:payload}),{AUTH});
 assert.equal(r.status,status,path);
 return r.json();
}
async function authorize(path,scope){
 const {client_id}=await json(oauth+"register",{redirect_uris:[redirect_uri]},"",201);
 const code_verifier=randomBytes(32).toString("base64url"),resource=base+path;
 const query=new URLSearchParams({resource,redirect_uri,client_id,scope,code_challenge:Buffer.from(sha256(code_verifier),"hex").toString("base64url"),code_challenge_method:"S256",state:"fixture",response_type:"code"});
 const request=await hit(oauth+"authorize?"+query,200,owner);
 const body=await request.text();
 const accepted=await hit(oauth+"authorize",303,owner+"; "+request.headers.get("set-cookie").split(";")[0],{request:field(body,"request"),csrf:field(body,"csrf")});
 const code=new URL(accepted.headers.get("location")).searchParams.get("code");
 const args={client_id,redirect_uri,code_verifier,resource,code,grant_type:"authorization_code"};
 const token=await(await hit(oauth+"token",200,"",args)).json();
 await hit(oauth+"token",400,"",args);
 return {client_id,token:token.access_token};
}
const v1="/api/editorial/mcp",v2="/api/editorial/v2/mcp";
const one=await authorize(v1,"editorial:read sandbox:draft"),two=await authorize(v2,"editorial:read");
const call=(name,args)=>({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}});
await json(v1,call("sandbox_list"),two.token,401);
const input={revision:0,lang:"fr",title:"privé",body:"essai"};
const created=await json(v1,call("sandbox_save",input),one.token);
const draft=JSON.parse(created.result.content[0].text);
assert.equal(draft.visible,false);
assert.equal((await json(v2,call("sandbox_save",input),two.token)).result.isError,true);
const readback=await json(v2,call("sandbox_get",{id:draft.id,lang:"fr"}),two.token);
assert.equal(JSON.parse(readback.result.content[0].text).edition.title,input.title);
await hit("/preview/"+draft.id,404);
await hit(oauth+"revoke",200,"",one);
await json(v1,call("sandbox_list"),one.token,401);
console.log("MCP integration OK");
