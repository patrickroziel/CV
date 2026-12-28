import assert from "node:assert/strict";
const base="https://patrickroziel-owner.patrickroziel.workers.dev";
async function hit(path,status,opts={}){
 const r=await fetch(base+path,{...opts,redirect:"manual",signal:AbortSignal.timeout(25000)});
 console.log("OWNER",path.split("?")[0],r.status);
 assert.equal(r.status,status);
 return r;
}
const post=data=>({method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)});
const page=await(await hit("/",200)).text();
if(page.includes("/setup")){
 const r=await hit("/setup",200,{method:"POST",headers:{origin:base}});
 assert.ok(r.headers.get("set-cookie")?.includes("HttpOnly"));
 assert.match(await r.text(),/github.com\/settings\/apps\/new/);
}
await hit("/api/backoffice/callback?state=bad",403);
await hit("/api/editorial/setup/github/callback?state=bad",403);
const meta=await(await hit("/.well-known/oauth-authorization-server",200)).json();
assert.equal(meta.issuer,base);
assert.deepEqual(meta.scopes_supported,["editorial:read","offline_access"]);
for(const path of ["/api/editorial/mcp","/api/editorial/v2/mcp"]){
 const resource=await(await hit("/.well-known/oauth-protected-resource"+path,200)).json();
 assert.equal(resource.resource,base+path);
 const r=await hit(path,401,post({method:"tools/list"}));
 assert.ok(r.headers.get("www-authenticate").includes(base));
}
await hit("/api/editorial/oauth/register",400,post({redirect_uris:["https://example.invalid/"]}));
console.log("OWNER_CHECK_OK");
