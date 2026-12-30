import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
// Same host substitution as in the two-module deployment of the isolated Worker.
const moduleUrl=s=>"data:text/javascript;base64,"+Buffer.from(s).toString("base64");
const source=n=>readFileSync(new URL("./"+n+".mjs",import.meta.url),"utf8");
const lab="patrickroziel-safari-lab.patrickroziel.workers.dev";
const upstream=source("continuity-safari-candidate").replace("patrickroziel-continuity.patrickroziel.workers.dev",lab);
const {default:worker}=await import(moduleUrl(source("navigation-lab").replace("./continuity-safari-candidate.mjs",moduleUrl(upstream))));
let ready=false,calls=0;
const env={SITE:{fetch:()=>new Response("js",{headers:{"content-type":"text/javascript"}})},VAULT:{fetch:u=>{
 calls++;
 if(u.endsWith("/ready"))return Response.json({ready});
 return new Response(null,{status:404});
}}};
const get=(p,headers={})=>worker.fetch(new Request("https://"+lab+p,{headers}),env);
assert.equal((await get("/fr/scope")).status,503);
assert.equal((await get("/fr/scope?_rsc=x",{rsc:"1","next-router-prefetch":"1","sec-fetch-mode":"navigate"})).status,503);
assert.equal((await get("/fr/scope?_rsc=x",{rsc:"1","next-router-prefetch":"1","sec-fetch-mode":"cors"})).status,204);
assert.match((await get("/_next/static/chunks/0wt4bx7eya5il.js")).headers.get("cache-control"),/immutable/);
assert.equal((await get("/_next/static/chunks/unhashed.js")).headers.get("cache-control"),null);
const denied=await get("/api/editorial/assets/00000000-0000-0000-0000-000000000000/file.js");
assert.equal(denied.status,404);
assert.match(denied.headers.get("cache-control"),/no-store/);
assert.equal(calls,3);
assert.equal((await worker.fetch(new Request("https://patrickroziel.com/fr/notes"),env)).status,404);
console.log("Navigation lab isolation, cache scope and closed vault OK");
