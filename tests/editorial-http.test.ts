import { test, before } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { POST, GET as mcpGet } from "../src/app/api/editorial/mcp/route";
import { POST as v2Post } from "../src/app/api/editorial/v2/mcp/route";
import { GET as v2Metadata } from "../src/app/.well-known/oauth-protected-resource/api/editorial/v2/mcp/route";
import { GET as metadata } from "../src/app/.well-known/oauth-protected-resource/route";
import { GET as issuer } from "../src/app/.well-known/oauth-authorization-server/route";
import { returnToClientHtml, validateBrowserOrigin } from "../src/lib/server/editorial/http";
import { normalizeEditorialCall } from "../src/lib/server/editorial/mcp-args";
import { isEditorialResource } from "../src/lib/server/editorial/config";
import { editorialV2Instructions } from "../src/lib/server/editorial/mcp";
import { verifyPublication, probeHostedMedia } from "../src/lib/server/editorial/verify";
import { editorialService } from "../src/lib/server/editorial/adapter";
import { versionOf } from "../src/lib/server/editorial/fingerprint";
import { concealHiddenPost } from "../src/lib/post-publication";
import type { PortfolioData, SocialPost } from "../src/lib/types";

before(()=>{process.env.EDITORIAL_MCP_ENABLED="true";process.env.EDITORIAL_WRITES_ENABLED="false";process.env.EDITORIAL_CRYPTO_KEY=randomBytes(32).toString("base64");process.env.EDITORIAL_BASE_URL="https://editorial-preview.example";process.env.VERCEL_ENV="preview";process.env.R2_STORE_PREFIX="patrick-roziel/sandbox/http-test";});
const request=(message:unknown,headers:Record<string,string>={})=>new Request("https://editorial-preview.example/api/editorial/mcp",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json, text/event-stream",...headers},body:JSON.stringify(message)});
test("MCP initializes anonymously without reading private R2 data",async()=>{
  const response=await POST(request({jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"integration-test",version:"1"}}}));
  assert.equal(response.status,200);const data=await response.json();assert.equal(data.result.serverInfo.name,"patrick-roziel-editorial");assert.equal(data.result.serverInfo.version,"1.14.0");assert.equal(response.headers.get("cache-control"),"private, no-store");
});
test("MCP tool discovery includes OAuth metadata and accurate write annotations",async()=>{
  const response=await POST(request({jsonrpc:"2.0",id:2,method:"tools/list",params:{}}));assert.equal(response.status,200);const data=await response.json();
  const tools=data.result.tools;assert.equal(tools.length,20);
  const prepare=tools.find((t:{name:string;inputSchema:{additionalProperties?:boolean;required:string[];properties:Record<string,{type?:string;format?:string;anyOf?:unknown}>}})=>t.name==="editorial_prepare");
  assert.equal(prepare.inputSchema.required.includes("removeInlineMedia"),false);
  assert.equal(prepare.inputSchema.required.includes("replaceInlineMedia"),false);
  assert.equal(prepare.inputSchema.properties.removeInlineMedia.type,"array");
  assert.equal(prepare.inputSchema.properties.removeInlineMedia.anyOf,undefined);
  assert.equal(prepare.inputSchema.properties.replaceInlineMedia.type,"array");
  const changes=prepare.inputSchema.properties.changes as {properties:Record<string,{type?:string;anyOf?:unknown;format?:string}>};
  assert.equal(changes.properties.removeInlineMedia.type,"array");
  assert.equal(changes.properties.removeInlineMedia.anyOf,undefined);
  assert.equal(changes.properties.coverVideoUrl.type,"string");
  assert.equal(changes.properties.coverVideoUrl.anyOf,undefined);
  assert.equal(changes.properties.coverVideoUrl.format,undefined);
  assert.equal(changes.properties.coverVideoName.type,"string");
  assert.equal(changes.properties.coverVideoName.anyOf,undefined);
  assert.equal(prepare.inputSchema.additionalProperties,false);
  const removal=tools.find((t:{name:string;inputSchema:{required:string[];properties:Record<string,{type?:string;anyOf?:unknown}>}})=>t.name==="editorial_remove_inline_media");
  assert.ok(removal.inputSchema.required.includes("removeInlineMedia"));
  assert.equal(removal.inputSchema.properties.removeInlineMedia.type,"array");
  assert.equal(removal.inputSchema.properties.removeInlineMedia.anyOf,undefined);
  const importer=tools.find((t:{name:string;inputSchema:{required:string[];properties:Record<string,{type?:string;format?:string}>}})=>t.name==="editorial_import_url");
  for (const field of ["url","name","mime","alt","caption","credit","license"]) {
    assert.ok(importer.inputSchema.required.includes(field));
    assert.equal(importer.inputSchema.properties[field].type,"string");
    assert.equal(importer.inputSchema.properties[field].format,undefined);
  }
  const attachment=tools.find((t:{name:string;inputSchema:{type?:string;$schema?:string;$defs?:{OpenAIFile?:{type?:string;required?:string[];additionalProperties?:boolean;properties?:Record<string,{type?:string;anyOf?:unknown;format?:string}>}};properties:{file:{$ref?:string;type?:string;additionalProperties?:boolean;required?:string[];properties?:Record<string,{type?:string;anyOf?:unknown;format?:string}>}};required:string[]}})=>t.name==="editorial_import_file");
  assert.equal(attachment.inputSchema.type,"object");
  assert.equal(attachment.inputSchema.$schema,undefined);
  assert.deepEqual(attachment.inputSchema.required,["file"]);
  const file=attachment.inputSchema.properties.file;
  assert.equal(file.$ref,undefined);
  assert.equal(file.type,"object");
  assert.equal(file.additionalProperties,false);
  assert.deepEqual(file.required,["download_url","file_id"]);
  for (const field of ["download_url","file_id","mime_type","file_name"]) {
    assert.equal(file.properties?.[field].type,"string");
    assert.equal(file.properties?.[field].anyOf,undefined);
    assert.equal(file.properties?.[field].format,undefined);
  }
  assert.equal(file.required?.includes("mime_type"),false);
  assert.equal(file.required?.includes("file_name"),false);
  const fileDef=attachment.inputSchema.$defs?.OpenAIFile;
  assert.equal(fileDef?.type,"object");
  assert.equal(fileDef?.additionalProperties,false);
  assert.deepEqual(fileDef?.required,["download_url","file_id"]);
  for (const field of ["download_url","file_id","mime_type","file_name"]) {
    assert.equal(fileDef?.properties?.[field].type,"string");
    assert.equal(fileDef?.properties?.[field].anyOf,undefined);
    assert.equal(fileDef?.properties?.[field].format,undefined);
  }
  const lookup=tools.find((t:{name:string;inputSchema:{required:string[];properties:Record<string,{type?:string;format?:string}>}})=>t.name==="editorial_get_media");
  assert.deepEqual(lookup.inputSchema.required,["id"]);
  assert.equal(lookup.inputSchema.properties.id.format,undefined);
  const quote=tools.find((t:{name:string;annotations:{destructiveHint:boolean};inputSchema:{required:string[];properties:Record<string,{type?:string;format?:string;enum?:unknown;pattern?:string}>}})=>t.name==="editorial_light_quote");
  for (const field of ["operation","id","quote","author","source","sourceUrl","status"]) {
    assert.ok(quote.inputSchema.required.includes(field));
    assert.equal(quote.inputSchema.properties[field].type,"string");
    assert.equal(quote.inputSchema.properties[field].format,undefined);
    assert.equal(quote.inputSchema.properties[field].enum,undefined);
    assert.equal(quote.inputSchema.properties[field].pattern,undefined);
  }
  assert.equal(quote.annotations.destructiveHint,false);
  const finder=tools.find((t:{name:string;inputSchema:{required:string[];properties:Record<string,{type?:string;format?:string}>}})=>t.name==="editorial_list_lights");
  assert.deepEqual(finder.inputSchema.required,["query"]);
  assert.equal(finder.inputSchema.properties.query.format,undefined);
  const checker=tools.find((t:{name:string;inputSchema:{required:string[];properties:Record<string,{type?:string;format?:string}>}})=>t.name==="editorial_verify_light");
  assert.deepEqual(checker.inputSchema.required,["id"]);
  assert.equal(checker.inputSchema.properties.id.format,undefined);
  const poster=tools.find((t:{name:string;inputSchema:{required:string[];properties:Record<string,{type?:string;format?:string}>}})=>t.name==="editorial_set_video_poster");
  for (const field of ["id","mediaId","posterUrl"]) {
    assert.ok(poster.inputSchema.required.includes(field));
    assert.equal(poster.inputSchema.properties[field].type,"string");
    assert.equal(poster.inputSchema.properties[field].format,undefined);
  }
  assert.deepEqual(tools.find((t:{name:string})=>t.name==="editorial_import_file")._meta["openai/fileParams"],["file"]);
  const cards=tools.find((t:{name:string;annotations:{destructiveHint:boolean;openWorldHint:boolean};_meta:{securitySchemes:{scopes:string[]}[]};inputSchema:{additionalProperties?:boolean;required:string[];properties:Record<string,{type?:string;format?:string;maxLength?:number}>}})=>t.name==="editorial_link_preview");
  assert.deepEqual([...cards.inputSchema.required].sort(),["afterParagraph","expectedVersion","id","url"]);
  for (const field of ["url","id","expectedVersion","afterParagraph"]) {
    assert.equal(cards.inputSchema.properties[field].type,"string");
    assert.equal(cards.inputSchema.properties[field].format,undefined);
    assert.equal(cards.inputSchema.properties[field].maxLength,undefined);
  }
  assert.equal(cards.annotations.destructiveHint,false);
  assert.equal(cards.annotations.openWorldHint,false);
  assert.equal(cards.inputSchema.additionalProperties,false);
  assert.ok(cards._meta.securitySchemes[0].scopes.includes("editorial:publish"));
  const cover=tools.find((t:{name:string;annotations:{destructiveHint:boolean};inputSchema:{additionalProperties?:boolean;required:string[];properties:Record<string,{type?:string;format?:string;anyOf?:unknown}>}})=>t.name==="editorial_set_cover_video");
  assert.deepEqual([...cover.inputSchema.required].sort(),["coverVideoName","coverVideoUrl","expectedVersion","id"]);
  for (const field of ["id","expectedVersion","coverVideoUrl","coverVideoName"]) {
    assert.equal(cover.inputSchema.properties[field].type,"string");
    assert.equal(cover.inputSchema.properties[field].format,undefined);
    assert.equal(cover.inputSchema.properties[field].anyOf,undefined);
  }
  assert.equal(cover.inputSchema.additionalProperties,false);
  assert.equal(cover.annotations.destructiveHint,false);
  assert.equal(tools.find((t:{name:string})=>t.name==="editorial_get").annotations.readOnlyHint,true);
  const commit=tools.find((t:{name:string})=>t.name==="editorial_commit");assert.equal(commit.annotations.readOnlyHint,false);assert.equal(commit.annotations.idempotentHint,true);assert.ok(commit._meta.securitySchemes[0].scopes.includes("editorial:publish"));
});
test("a ChatGPT file id string is accepted before schema validation",()=>{
  const message={jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"editorial_import_file",arguments:{file:"file_00000000d72c8210b23d412bd79fdb91",name:"image.png",mime:"image/png"}}};
  normalizeEditorialCall(message);
  assert.deepEqual(message.params.arguments.file,{download_url:"",file_id:"file_00000000d72c8210b23d412bd79fdb91",mime_type:"image/png",file_name:"image.png"});
  const linked={method:"tools/call",params:{name:"editorial_import_file",arguments:{file:"https://files.oaiusercontent.com/image.png"}}};
  normalizeEditorialCall(linked);
  assert.equal((linked.params.arguments.file as unknown as {download_url:string}).download_url,"https://files.oaiusercontent.com/image.png");
  const official: { method: string; params: { name: string; arguments: { file: Record<string, unknown> } } } = { method: "tools/call", params: { name: "editorial_import_file", arguments: { file: { download_url: "https://files.oaiusercontent.com/a.png", file_id: "file_abc", mime_type: null, file_name: "photo.png" } } } };
  normalizeEditorialCall(official);
  assert.equal(official.params.arguments.file.download_url,"https://files.oaiusercontent.com/a.png");
  assert.equal(official.params.arguments.file.file_id,"file_abc");
  assert.equal("mime_type" in official.params.arguments.file,false);
  assert.equal(official.params.arguments.file.file_name,"photo.png");
  assert.equal("name" in official.params.arguments,false);
  const legacy: { method: string; params: { name: string; arguments: Record<string, unknown> } } = { method: "tools/call", params: { name: "editorial_import_file", arguments: { file: { download_link: "https://files.oaiusercontent.com/a.pdf", file_id: "file_pdf", mime_type: "application/pdf" }, name: "note.pdf", mime: "application/pdf" } } };
  normalizeEditorialCall(legacy);
  const legacyFile = legacy.params.arguments.file as Record<string, unknown>;
  assert.equal(legacyFile.download_url,"https://files.oaiusercontent.com/a.pdf");
  assert.equal("download_link" in legacyFile,false);
  assert.equal(legacyFile.file_name,"note.pdf");
  assert.equal("name" in legacy.params.arguments,false);
  assert.equal("mime" in legacy.params.arguments,false);
  const preview: { method: string; params: { name: string; arguments: Record<string, string> } } = { method: "tools/call", params: { name: "editorial_link_preview", arguments: { url: "https://patrickroziel.com/notes/74d207ec-f487-4c2d-bf27-cc198597a316" } } };
  normalizeEditorialCall(preview);
  assert.equal(preview.params.arguments.id,"");
  assert.equal(preview.params.arguments.expectedVersion,"");
  assert.equal(preview.params.arguments.afterParagraph,"");
  const coverCall: { method: string; params: { name: string; arguments: Record<string, unknown> } } = { method: "tools/call", params: { name: "editorial_set_cover_video", arguments: { id: "74d207ec-f487-4c2d-bf27-cc198597a316", expectedVersion: "a".repeat(64), coverVideoUrl: null, coverVideoName: null } } };
  normalizeEditorialCall(coverCall);
  assert.equal(coverCall.params.arguments.coverVideoUrl,"");
  assert.equal(coverCall.params.arguments.coverVideoName,"");
});
test("anonymous tool calls are blocked before any storage read and advertise OAuth discovery",async()=>{
  const response=await POST(request({jsonrpc:"2.0",id:3,method:"tools/call",params:{name:"editorial_list",arguments:{}}}));assert.equal(response.status,401);assert.match(response.headers.get("www-authenticate")??"",/oauth-protected-resource/);
});
test("MCP rejects foreign origins, batches, invalid JSON, oversized bodies and forged tokens",async()=>{
  assert.equal((await POST(request({jsonrpc:"2.0",id:1,method:"tools/list"},{Origin:"https://evil.example"}))).status,403);
  assert.equal((await POST(request([]))).status,400);
  assert.equal((await POST(new Request("https://editorial-preview.example/api/editorial/mcp",{method:"POST",headers:{"Content-Type":"application/json"},body:"{"}))).status,400);
  assert.equal((await POST(request({data:"x".repeat(3_000_001)}))).status,413);
  assert.equal((await POST(request({jsonrpc:"2.0",id:1,method:"tools/list"},{Authorization:"Bearer forged"}))).status,200);
  assert.equal((await POST(request({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"editorial_get",arguments:{id:"74d207ec-f487-4c2d-bf27-cc198597a316"}}},{Authorization:"Bearer forged"}))).status,401);
  assert.equal(mcpGet().status,405);
});
test("Editorial V2 keeps all legacy tools and adds Work operations only on V2", async () => {
  const response = await v2Post(request({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "v2", version: "1" } } }));
  const init = await response.json();
  assert.equal(init.result.serverInfo.name, "Editorial V2");
  assert.equal(init.result.serverInfo.version, "2.5.0");
  const listed = await v2Post(request({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }));
  const data = await listed.json();
  const names = data.result.tools.map((tool: { name: string }) => tool.name);
  const legacy = await (await POST(request({jsonrpc:"2.0",id:2,method:"tools/list",params:{}}))).json();
  const legacyNames=legacy.result.tools.map((tool:{name:string})=>tool.name);
  assert.equal(legacyNames.length,20);
  assert.deepEqual(names.filter((name:string)=>!name.startsWith("editorial_work_")),legacyNames);
  const workNames=["editorial_work_list","editorial_work_get","editorial_work_prepare","editorial_work_prepare_create","editorial_work_commit","editorial_work_verify","editorial_work_prepare_restore"];
  assert.deepEqual(names.filter((name:string)=>name.startsWith("editorial_work_")).sort(),workNames.sort());
  for(const name of workNames){
    const tool=data.result.tools.find((t:{name:string})=>t.name===name);
    assert.ok(tool._meta.securitySchemes.some((scheme:{scopes:string[]})=>scheme.scopes.includes("editorial:read")));
    const isWrite=["editorial_work_prepare","editorial_work_prepare_create","editorial_work_commit","editorial_work_prepare_restore"].includes(name);
    assert.equal(tool.annotations.readOnlyHint,!isWrite);
    if(isWrite)assert.ok(tool._meta.securitySchemes.some((scheme:{scopes:string[]})=>scheme.scopes.includes("editorial:publish")));
  }
  assert.equal((await v2Post(request({jsonrpc:"2.0",id:3,method:"tools/call",params:{name:"editorial_work_list",arguments:{}}}))).status,401);
  assert.equal(data.result.nextCursor, undefined);
  for (const name of ["editorial_set_cover_video", "editorial_link_preview", "editorial_import_file", "editorial_prepare", "editorial_commit"]) assert.ok(names.includes(name));
  const imported = data.result.tools.find((tool: { name: string }) => tool.name === "editorial_import_file");
  assert.equal(imported.inputSchema.properties.file.type, "object");
  assert.equal(imported.inputSchema.properties.file.$ref, undefined);
  assert.deepEqual(imported.inputSchema.properties.file.required, ["download_url", "file_id"]);
  assert.deepEqual(imported._meta["openai/fileParams"], ["file"]);
  assert.deepEqual(imported.inputSchema.$defs.OpenAIFile.required, ["download_url", "file_id"]);
  assert.ok(editorialV2Instructions.slice(0, 512).includes("editorial_set_cover_video"));
  assert.equal(isEditorialResource("https://editorial-preview.example/api/editorial/v2/mcp"), true);
  assert.equal(isEditorialResource("https://editorial-preview.example/api/editorial/mcp"), true);
  assert.equal(isEditorialResource("https://evil.example/api/editorial/v2/mcp"), false);
  const metadata = await v2Metadata();
  assert.equal((await metadata.json()).resource, "https://editorial-preview.example/api/editorial/v2/mcp");
});
test("accepted consent stays on our site and only links back to ChatGPT",()=>{
  const redirect="https://chatgpt.com/connector_platform_oauth_redirect?code=abc&state=xyz&iss=https://patrickroziel.com";
  const html=returnToClientHtml(redirect);
  assert.match(html,/Revenir à ChatGPT/);
  assert.match(html,/code=abc&amp;state=xyz/);
  assert.throws(()=>returnToClientHtml("https://evil.example/callback"),/Retour/);
});
test("consent POST from a foreign origin is refused before any form check",()=>{
  assert.throws(()=>validateBrowserOrigin(new Request("https://editorial-preview.example/api/editorial/oauth/authorize",{method:"POST",headers:{Origin:"https://evil.example"}})),/Origine interdite/);
  assert.doesNotThrow(()=>validateBrowserOrigin(new Request("https://editorial-preview.example/api/editorial/oauth/authorize",{method:"POST",headers:{Origin:"https://editorial-preview.example"}})));
});
test("protected resource, issuer, PKCE and resource audience agree",async()=>{
  const resource=await metadata().json();const authorization=await issuer().json();assert.equal(resource.resource,"https://editorial-preview.example/api/editorial/mcp");assert.deepEqual(resource.authorization_servers,[authorization.issuer]);assert.deepEqual(authorization.code_challenge_methods_supported,["S256"]);assert.deepEqual(authorization.token_endpoint_auth_methods_supported,["none"]);assert.ok(authorization.scopes_supported.includes("offline_access"));
});
test("cover checks fall back from a blocked HEAD to a ranged GET on the same host",async(t)=>{
  let methods:string[]=[];
  t.mock.method(globalThis,"fetch",async(_input:string|URL|Request,init?:RequestInit)=>{
    methods.push(init?.method??"GET");
    return new Response(null,{status:methods.at(-1)==="HEAD"?403:206});
  });
  const result=await probeHostedMedia("https://media.patrickroziel.com/patrick-roziel/social/cover.jpeg");
  assert.deepEqual(methods,["HEAD","GET"]);
  assert.equal(result.accessible,true);assert.equal(result.status,206);
});
test("publication verification detects a stale rendered page and stale public content",async(t)=>{
  const post:SocialPost={id:"d92aa3da-429e-4ac8-a7b8-75313eb53ef1",title:"Titre vérifié",description:"<p>Texte exact à vérifier.</p>",universe:"notes",category:"Essais",date:"2026-11-29",visible:true,order:0,tags:[],youtubeUrl:null,fileUrl:null,fileKind:null,fileName:null};
  t.mock.method(editorialService,"current",async()=>({etag:"1",value:{revision:1,data:{socialPosts:[post]} as PortfolioData}}));
  let publicPost=concealHiddenPost(post);let pageVersion=versionOf(publicPost);
  t.mock.method(globalThis,"fetch",async(input:string|URL|Request)=>{
    const url=new URL(String(input));assert.equal(url.origin,"https://editorial-preview.example");
    return url.pathname==="/api/portfolio"?Response.json({data:{socialPosts:[publicPost]}}):new Response(`<html><meta name="pr-editorial-version" content="${pageVersion}"></html>`);
  });
  const principal={subject:"307225840" as const,clientId:"test",scopes:["editorial:read"]};
  const args={id:post.id,expectedVersion:versionOf(post)};
  assert.equal((await verifyPublication(principal,args)).verified,true);
  pageVersion="0".repeat(64);const stalePage=await verifyPublication(principal,args);assert.equal(stalePage.storageVerified,true);assert.equal(stalePage.pageVerified,false);assert.equal(stalePage.verified,false);
  pageVersion=versionOf(post);publicPost={...post,description:"<p>Ancien texte en cache.</p>"};assert.equal((await verifyPublication(principal,args)).verified,false);
});
