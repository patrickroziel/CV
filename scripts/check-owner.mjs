import assert from "node:assert/strict";
const base="https://patrickroziel-owner.patrickroziel.workers.dev";
async function hit(path,status,opts={}){
 const r=await fetch(base+path,{...opts,redirect:"manual",signal:AbortSignal.timeout(25000)});
 console.log("OWNER",path.split("?")[0],r.status);
 assert.equal(r.status,status);
 return r;
}
const post=data=>({method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)});
const landing=await hit("/",200);
assert.equal(landing.headers.get("referrer-policy"),"strict-origin");
const page=await landing.text();
// Node fetch is a CORS request. Only document navigation may enter with an opaque origin.
await hit("/",403,{mode:"cors",headers:{origin:"null"}});
await hit("/setup",303);
const miss=await hit("/missing",404,{headers:{accept:"text/html"}});
assert.match(await miss.text(),/Revenir/);
for(const origin of ["null","https://invalid.example",base]){
 const bad=await hit("/setup",403,{method:"POST",headers:{origin,accept:"text/html"},body:new URLSearchParams({nonce:"wrong"})});
 assert.match(await bad.text(),/Connexion refusée/);
}
if(page.includes("/setup")){
 const nonce=page.match(/name="nonce" value="([^"]+)"/)[1];
 const r=await hit("/setup",200,{method:"POST",headers:{origin:base,cookie:landing.headers.get("set-cookie").split(";")[0]},body:new URLSearchParams({nonce})});
 assert.ok(r.headers.get("set-cookie")?.includes("HttpOnly"));
 assert.match(await r.text(),/github.com\/settings\/apps\/new/);
}
await hit("/api/backoffice/callback?state=bad",403);
await hit("/api/editorial/setup/github/callback?state=bad",403);
const meta=await(await hit("/.well-known/oauth-authorization-server",200)).json();
assert.equal(meta.issuer,base);
assert.deepEqual(meta.scopes_supported,["editorial:read","sandbox:draft","offline_access"]);
for(const path of ["/api/editorial/mcp","/api/editorial/v2/mcp"]){
 const resource=await(await hit("/.well-known/oauth-protected-resource"+path,200)).json();
 assert.equal(resource.resource,base+path);
 const r=await hit(path,401,post({method:"tools/list"}));
 assert.ok(r.headers.get("www-authenticate").includes(base));
}
await hit("/api/editorial/oauth/register",400,post({redirect_uris:["https://example.invalid/"]}));
await hit("/guard",403);
await hit("/studio",303);
await hit("/studio",404,post({}));
assert.match(await(await hit("/preview",200)).text(),/Publications de test/);
await hit("/preview/00000000-0000-4000-8000-000000000000",404);
console.log("OWNER_CHECK_OK");
