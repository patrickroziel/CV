import { test, before } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { POST, GET as mcpGet } from "../src/app/api/editorial/mcp/route";
import { GET as metadata } from "../src/app/.well-known/oauth-protected-resource/route";
import { GET as issuer } from "../src/app/.well-known/oauth-authorization-server/route";

before(()=>{process.env.EDITORIAL_MCP_ENABLED="true";process.env.EDITORIAL_WRITES_ENABLED="false";process.env.EDITORIAL_CRYPTO_KEY=randomBytes(32).toString("base64");process.env.EDITORIAL_BASE_URL="https://editorial-preview.example";process.env.VERCEL_ENV="preview";process.env.R2_STORE_PREFIX="patrick-roziel/sandbox/http-test";});
const request=(message:unknown,headers:Record<string,string>={})=>new Request("https://editorial-preview.example/api/editorial/mcp",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json, text/event-stream",...headers},body:JSON.stringify(message)});
test("MCP initializes anonymously without reading private R2 data",async()=>{
  const response=await POST(request({jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"integration-test",version:"1"}}}));
  assert.equal(response.status,200);const data=await response.json();assert.equal(data.result.serverInfo.name,"patrick-roziel-editorial");assert.equal(response.headers.get("cache-control"),"private, no-store");
});
test("MCP tool discovery includes OAuth metadata and accurate write annotations",async()=>{
  const response=await POST(request({jsonrpc:"2.0",id:2,method:"tools/list",params:{}}));assert.equal(response.status,200);const data=await response.json();
  const tools=data.result.tools;assert.equal(tools.length,8);
  assert.equal(tools.find((t:{name:string})=>t.name==="editorial_get").annotations.readOnlyHint,true);
  const commit=tools.find((t:{name:string})=>t.name==="editorial_commit");assert.equal(commit.annotations.readOnlyHint,false);assert.equal(commit.annotations.idempotentHint,true);assert.ok(commit._meta.securitySchemes[0].scopes.includes("editorial:publish"));
});
test("anonymous tool calls are blocked before any storage read and advertise OAuth discovery",async()=>{
  const response=await POST(request({jsonrpc:"2.0",id:3,method:"tools/call",params:{name:"editorial_list",arguments:{}}}));assert.equal(response.status,401);assert.match(response.headers.get("www-authenticate")??"",/oauth-protected-resource/);
});
test("MCP rejects foreign origins, batches, invalid JSON, oversized bodies and forged tokens",async()=>{
  assert.equal((await POST(request({jsonrpc:"2.0",id:1,method:"tools/list"},{Origin:"https://evil.example"}))).status,403);
  assert.equal((await POST(request([]))).status,400);
  assert.equal((await POST(new Request("https://editorial-preview.example/api/editorial/mcp",{method:"POST",headers:{"Content-Type":"application/json"},body:"{"}))).status,400);
  assert.equal((await POST(request({data:"x".repeat(3_000_001)}))).status,413);
  assert.equal((await POST(request({jsonrpc:"2.0",id:1,method:"tools/list"},{Authorization:"Bearer forged"}))).status,401);
  assert.equal(mcpGet().status,405);
});
test("protected resource, issuer, PKCE and resource audience agree",async()=>{
  const resource=await metadata().json();const authorization=await issuer().json();assert.equal(resource.resource,"https://editorial-preview.example/api/editorial/mcp");assert.deepEqual(resource.authorization_servers,[authorization.issuer]);assert.deepEqual(authorization.code_challenge_methods_supported,["S256"]);assert.deepEqual(authorization.token_endpoint_auth_methods_supported,["none"]);assert.ok(authorization.scopes_supported.includes("offline_access"));
});
