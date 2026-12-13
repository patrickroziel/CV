import {test,before} from "node:test";
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {assetResponse,type AssetAccess} from "../src/lib/server/editorial/asset-response";
import {importChatGptFile,type PrivateAsset,assetPath} from "../src/lib/server/editorial/private-assets";
import {importAuthorizedImage} from "../src/lib/server/editorial/import-url";
import {getImportedMedia} from "../src/lib/server/editorial/media-lookup";
import {sealBytes,unsealBytes} from "../src/lib/server/editorial/crypto";
import type {PortfolioData,SocialPost} from "../src/lib/types";
before(()=>{process.env.EDITORIAL_CRYPTO_KEY=randomBytes(32).toString("base64");process.env.EDITORIAL_MCP_ENABLED="true";process.env.EDITORIAL_WRITES_ENABLED="true";process.env.VERCEL_ENV="preview";process.env.R2_STORE_PREFIX="patrick-roziel/sandbox/assets-test";});
const asset:PrivateAsset={id:"5a37090f-cd44-424f-a9a6-5e33b245f5b9",key:"encrypted.bin",name:"image.png",mime:"image/png",size:6,iv:"",tag:"",sha256:"",clientId:"test"};
const post={id:"06b313bf-b1c3-4bcf-9a6f-6027b7bf0b29",visible:false,universe:"notes",title:"Draft",category:"Essais",description:`<p><a href="https://patrickroziel.com${assetPath(asset)}">Fichier</a></p>`,inlineMedia:[]} as unknown as SocialPost;
const request=(headers:Record<string,string>={},method="GET")=>new Request(`https://patrickroziel.com${assetPath(asset)}`,{headers,method});
const params={id:asset.id,filename:asset.name};
function fixture(){let fileReads=0;const data={socialPosts:[structuredClone(post)],ghostPages:[],lightNotes:[]} as unknown as PortfolioData;const access:AssetAccess={readAsset:async()=>asset,readPortfolio:async()=>data,isOwner:async()=>false,readBytes:async()=>{fileReads++;return Buffer.from("ABCDEF");}};return {data,access,fileReads:()=>fileReads};}
test("private draft files deny anonymous GET and HEAD before reading any bytes",async()=>{const f=fixture();assert.equal((await assetResponse(request(),params,f.access)).status,404);assert.equal((await assetResponse(request({},"HEAD"),params,f.access)).status,404);assert.equal(f.fileReads(),0);});
test("WIP hides a private body attachment while deliberately public covers remain visible",async()=>{const f=fixture();f.data.socialPosts[0].visible=true;f.data.socialPosts[0].contentHidden=true;assert.equal((await assetResponse(request(),params,f.access)).status,404);f.data.socialPosts[0].bookCoverUrl=`https://patrickroziel.com${assetPath(asset)}`;assert.equal((await assetResponse(request(),params,f.access)).status,200);});
test("owner authorization reads a draft attachment without making it public",async()=>{const f=fixture();f.access.isOwner=async()=>true;const response=await assetResponse(request(),params,f.access);assert.equal(await response.text(),"ABCDEF");assert.equal(response.headers.get("cache-control"),"private, no-store");f.access.isOwner=async()=>false;assert.equal((await assetResponse(request(),params,f.access)).status,404);});
test("published media supports byte ranges and becomes inaccessible on unpublish",async()=>{const f=fixture();f.data.socialPosts[0].visible=true;const response=await assetResponse(request({Range:"bytes=1-3"}),params,f.access);assert.equal(response.status,206);assert.equal(await response.text(),"BCD");assert.equal(response.headers.get("content-range"),"bytes 1-3/6");assert.equal((await assetResponse(request({Range:"bytes=99-100"}),params,f.access)).status,416);f.data.socialPosts[0].visible=false;assert.equal((await assetResponse(request(),params,f.access)).status,404);});
test("storage failures fail closed without returning private data",async()=>{const f=fixture();f.access.readPortfolio=async()=>{throw new Error("private details");};const response=await assetResponse(request(),params,f.access);assert.equal(response.status,503);assert.ok(!(await response.text()).includes("private details"));});
test("binary encryption authenticates the object context and rejects tampering",()=>{const bytes=Buffer.from("UNPUBLISHED FILE"),encrypted=sealBytes(bytes,"asset-a");assert.ok(!encrypted.body.includes(bytes));assert.deepEqual(unsealBytes(encrypted.body,"asset-a",encrypted.iv,encrypted.tag),bytes);assert.throws(()=>unsealBytes(encrypted.body,"asset-b",encrypted.iv,encrypted.tag));const modified=Buffer.from(encrypted.body);modified[0]^=1;assert.throws(()=>unsealBytes(modified,"asset-a",encrypted.iv,encrypted.tag));});
test("a bare ChatGPT file id is rejected without fetching and an expired id is not an upload error",async()=>{
  const owner={subject:"307225840" as const,clientId:"test",scopes:["editorial:media" as const,"editorial:read" as const]};
  await assert.rejects(importChatGptFile(owner,{file:{download_url:"",file_id:"file_00000000d72c8210b23d412bd79fdb91"}}),/file_00000000d72c8210b23d412bd79fdb91/);
  await assert.rejects(getImportedMedia(owner,"e3912d18-3e20-45d4-a8ba-ff70e1b7dbd1"),/introuvable/);
});
test("file imports reject SSRF, redirects to foreign hosts and oversized downloads",async(t)=>{
  const owner={subject:"307225840" as const,clientId:"test",scopes:["editorial:media"]};let calls=0;t.mock.method(globalThis,"fetch",async()=>{calls++;return new Response("",{status:302,headers:{Location:"http://127.0.0.1/"}});});for(const url of ["http://127.0.0.1/","https://files.oaiusercontent.com.evil.example/file","https://169.254.169.254/"])await assert.rejects(importChatGptFile(owner,{file:{download_url:url,file_id:"file-test"},name:"x.png",mime:"image/png"}));assert.equal(calls,0);await assert.rejects(importChatGptFile(owner,{file:{download_url:"https://files.oaiusercontent.com/fixture",file_id:"file-test"},name:"x.png",mime:"image/png"}));assert.equal(calls,1);});
test("url import publishes only an approved image and replays the same public URL",async()=>{
  const owner={subject:"307225840" as const,clientId:"test",scopes:["editorial:media" as const]};
  const memory=new Map<string,{url:string;mime:string;size:number;name:string;sha256:string}>();
  const png=Uint8Array.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,1]);
  let lookups=0;
  const net={
    lookup:async()=>{lookups++;return [{address:"203.0.113.10"}];},
    fetch:async(input:RequestInfo|URL)=>{
      const href=String(input);
      if(href.endsWith("/redirect"))return new Response(null,{status:302,headers:{Location:"https://evil.example/secret"}});
      if(href.endsWith("/html"))return new Response("<html></html>");
      return new Response(png);
    },
    publish:async()=>"https://media.patrickroziel.com/patrick-roziel/social/editorial/test.png",
    remember:async(id:string)=>memory.get(id)??null,
    save:async(id:string,value:{url:string;mime:string;size:number;name:string;sha256:string})=>{memory.set(id,value);},
  };
  await assert.rejects(importAuthorizedImage(owner,{url:"https://evil.example/a.png"},net),/non autorisée/);
  await assert.rejects(importAuthorizedImage(owner,{url:"https://fake-lumiere-a.akamaihd.net/a.png"},net),/non autorisée/);
  assert.equal(lookups,0);
  await assert.rejects(importAuthorizedImage(owner,{url:"https://files.oaiusercontent.com/redirect"},net),/non autorisée/);
  await assert.rejects(importAuthorizedImage(owner,{url:"https://files.oaiusercontent.com/html"},net),/pas une image/);
  await assert.rejects(importAuthorizedImage(owner,{url:"https://files.oaiusercontent.com/image"},{...net,lookup:async()=>[{address:"10.1.2.3"}]}),/refusée/);
  const first=await importAuthorizedImage(owner,{url:"https://files.oaiusercontent.com/image",name:"graphique.png",alt:"Graphique",caption:"Lecture",credit:"Patrick Roziel",license:"Tous droits réservés"},net);
  assert.equal(first.public,true);assert.equal(first.replayed,false);assert.equal(first.inline.alt,"Graphique");assert.equal(first.inline.credit,"Patrick Roziel");assert.match(first.marker,/\[\[MEDIA:media_[a-f0-9]{32}\]\]/);
  assert.equal(first.cover.coverSource,"cloudflare");
  const second=await importAuthorizedImage(owner,{url:"https://files.oaiusercontent.com/image"},net);
  assert.equal(second.replayed,true);assert.equal(second.url,first.url);
  assert.equal((await importAuthorizedImage(owner,{url:"https://lumiere-a.akamaihd.net/v1/images/alice.jpeg"},net)).public,true);
});
test("file imports enforce media scope and the download size before storage",async(t)=>{
  const input={file:{download_url:"https://files.oaiusercontent.com/fixture",file_id:"file-test"},name:"x.png",mime:"image/png"};let requests=0;t.mock.method(globalThis,"fetch",async()=>{requests++;return new Response("x",{headers:{"Content-Length":String(101*1024*1024)}});});await assert.rejects(importChatGptFile({subject:"307225840",clientId:"test",scopes:["editorial:read"]},input),/editorial:media/);assert.equal(requests,0);await assert.rejects(importChatGptFile({subject:"307225840",clientId:"test",scopes:["editorial:media"]},input),/volumineuse/);assert.equal(requests,1);
});
