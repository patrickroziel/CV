import worker from "./index.mjs";
import {seal,sha256} from "./crypto.mjs";
import {randomBytes} from "node:crypto";
import assert from "node:assert/strict";
process.env.EDITORIAL_CRYPTO_KEY=randomBytes(32).toString("base64");
const mode={};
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
 const r=await worker.fetch(new Request(base+path,{method:data?"POST":"GET",headers:{cookie,origin:base,...(data?{"content-length":String(body.toString().length)}:{})},body}),{AUTH,...mode});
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
const beforeRepeat=new Map(objects);
await hit(path,303,owner,{...save,revision:1});
assert.deepEqual(objects,beforeRepeat);
await hit(path.replace("lang=fr","lang=es"),409,owner,{...save,revision:1,title:"Hola"});
await hit(path,303,owner,{csrf,revision:1,action:"approveFr"});
await hit(path,409,owner,{csrf,revision:2,action:"publish"});
for(const [i,lang] of ["en","pl","es"].entries())
 await hit(path.replace("lang=fr","lang="+lang),303,owner,{...save,revision:2+i,title:"Hola",body:"text "+lang});
await hit(path,303,owner,{csrf,revision:5,action:"publish"});
assert.match(await get(pub+"?lang=es"),/Hola/);
const beforePublishedRepeat=new Map(objects);
await hit(path,303,owner,{...save,revision:6});
assert.deepEqual(objects,beforePublishedRepeat);
await hit(path,409,owner,{...save,revision:2});
assert.match(await get("/preview"),/Test/);
for(let i=0;i<2;i++){
 const page=await hit(pub,200),visitor=page.headers.get("set-cookie").split(";")[0];
 const html=await page.text();
 assert.doesNotMatch(html,/<script>/);
 const token=field(html,"token");
 await hit(pub,303,visitor,{token,revision:6,action:"like"});
 await hit(pub,303,visitor,{token,revision:6,action:"comment",body:"secret"+i});
}
assert.match(await get(pub),/J’aime · 2/);
assert.doesNotMatch(await get(pub),/secret/);
const admin=await get(path,owner);
await hit(path,303,owner,{csrf,action:"moderate",comment:field(admin,"comment"),version:field(admin,"version"),decision:"approved"});
assert.match(await get(pub),/secret0/);
assert.doesNotMatch(await get(pub),/secret1/);
await hit(path,303,owner,{csrf,revision:6,action:"withdraw"});
await hit(pub,404);
await hit(path,303,owner,{csrf,revision:7,action:"restore"});
await hit(pub,404);
console.log("Studio OK");

process.env.EDITORIAL_BASE_URL=base;
const config="patrick-roziel/sandbox/owner-v1/editorial-github-owner";
AUTH.put(config,JSON.stringify(seal({clientId:"fixture"},config)),{onlyIf:{}});
const oauth="/api/editorial/oauth/",redirect_uri="https://chatgpt.com/connector_platform_oauth_redirect";
async function json(path,data,bearer,status=200){
 const payload=JSON.stringify(data);
 const r=await worker.fetch(new Request(base+path,{method:"POST",headers:{"content-type":"application/json","content-length":String(Buffer.byteLength(payload)),authorization:"Bearer "+bearer},body:payload}),{AUTH,...mode});
 assert.equal(r.status,status,path);
 return r.json();
}
async function authorize(path,scope){
 const {client_id}=await json(oauth+"register",{redirect_uris:[redirect_uri]},"",201);
 const code_verifier=randomBytes(32).toString("base64url"),resource=base+path;
 const query=new URLSearchParams({resource,redirect_uri,client_id,scope,code_challenge:Buffer.from(sha256(code_verifier),"hex").toString("base64url"),code_challenge_method:"S256",state:"fixture",response_type:"code"});
 const request=await hit(oauth+"authorize?"+query,200,owner);
 const body=await request.text();
 assert.ok(body.includes(scope.split(" ").join(", ")));
 assert.equal(body.includes("Autoriser la validation et la publication sur confirmation"),scope.includes("editorial:publish"));
 const accepted=await hit(oauth+"authorize",303,owner+"; "+request.headers.get("set-cookie").split(";")[0],{request:field(body,"request"),csrf:field(body,"csrf")});
 const code=new URL(accepted.headers.get("location")).searchParams.get("code");
 const args={client_id,redirect_uri,code_verifier,resource,code,grant_type:"authorization_code"};
 const token=await(await hit(oauth+"token",200,"",args)).json();
 await hit(oauth+"token",400,"",args);
 assert.equal(token.scope,scope);
 return {client_id,token:token.access_token,...(token.refresh_token?{refresh:token.refresh_token}:{})};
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

const writer=await authorize(v2,"editorial:read sandbox:draft");
const api=async(name,args,token=writer.token)=>(await json(v2,call(name,args),token)).result;
const id=draft.id,editPath="/studio?id="+id,publicPath="/preview/"+id;
const update=async(action,revision)=>hit(editPath,303,owner,{csrf,revision,action});
async function translate(rev){
 await update("approveFr",rev++);
 for(const lang of ["en","pl","es"]){
  const r=await api("sandbox_save",{id,revision:rev++,lang,title:lang==="pl"?"Tytuł":lang,body:"test "+lang});
  assert.equal(JSON.parse(r.content[0].text).revision,rev);
 }
}
await translate(1);
await update("publish",5);
const patch={id,revision:6,lang:"fr",title:"Nouvelle version",body:"Nouvelle version privée"};
const saved=JSON.parse((await api("sandbox_save",patch)).content[0].text);
assert.equal(saved.publishedRevision,6);
assert.equal(saved.frenchApproved,false);
assert.equal((await api("sandbox_save",patch)).isError,true);
assert.equal((await api("sandbox_save",{...patch,action:"approveFr",revision:7,lang:"es"})).isError,true);
assert.doesNotMatch(await get(publicPath),/Nouvelle version/);
assert.doesNotMatch(await get("/preview"),/Nouvelle version/);
await translate(7);
const image={id,revision:11,data:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="};
assert.equal((await api("sandbox_cover",image,two.token)).isError,true);
assert.equal((await api("sandbox_cover",{...image,data:"YWJj"})).isError,true);
assert.equal(JSON.parse((await api("sandbox_cover",image)).content[0].text).revision,12);
await hit(publicPath+"?cover=1",404);
await update("publish",12);
assert.match(await get(publicPath),/Nouvelle version/);
assert.match(await get("/preview"),/Nouvelle version/);
assert.match(await get(publicPath+"?lang=pl"),/Tytuł/);
assert.equal(Buffer.from(await(await hit(publicPath+"?cover=1",200)).arrayBuffer()).toString("base64"),image.data);
await update("revokeCover",13);
await hit(publicPath+"?cover=1",404);
await update("restore",14);
await update("approveFr",15);
await update("publish",16);
await hit(publicPath+"?cover=1",404);
assert.match(await get(publicPath+"?lang=pl"),/Tytuł/);
await update("withdraw",17);
await hit(publicPath,404);
console.log("MCP V2 draft / approval / cover revocation OK");


const toolList={jsonrpc:"2.0",id:2,method:"tools/list"};
const catalog=(await json(v2,toolList,writer.token)).result.tools;
assert.ok(catalog.some(t=>t.name==="editorial_prepare"));
assert.ok(!(await json(v2,toolList,two.token)).result.tools.some(t=>t.name==="editorial_prepare"));
const oldClient=await authorize(v1,"editorial:read sandbox:draft");
assert.ok(!(await json(v1,toolList,oldClient.token)).result.tools.some(t=>t.name==="editorial_prepare"));
async function request(name,args){
 const resp=await api(name,args);
 assert.ok(!resp.isError,resp.content[0].text);
 return JSON.parse(resp.content[0].text);
}
const commit=({proposalId,contentSha256})=>request("editorial_commit",{proposalId,contentSha256});
const edition=lang=>({title:"Titre "+lang,subtitle:"Sous-titre "+lang,body:"<h2>Section "+lang+"</h2><p>Texte "+lang+" [[NOTE:a]] [[MEDIA:b]]</p>",category:"Musique",
 explanatoryNotes:[{id:"a",body:"Note "+lang,sourceUrl:"https://example.org/"}],
 inlineMedia:[{id:"b",type:"youtube",url:"https://www.youtube.com/watch?v=fixture",caption:"Clip "+lang}]});
const prep=await request("editorial_prepare",{lang:"fr",section:"notes",revision:0,changes:edition("fr")});
assert.equal((await api("editorial_commit",{proposalId:prep.proposalId,contentSha256:"bad"})).isError,true);
const post=await commit(prep);
assert.equal(post.revision,1);
assert.equal(post.id,prep.id);
await assert.rejects(commit(prep));
const studio="/studio?id="+post.id,reader="/preview/"+post.id;
const translateRich=(lang,revision,changes=edition(lang))=>request("editorial_prepare",{id:post.id,lang,revision,changes});
await assert.rejects(translateRich("es",1));
await hit(studio,303,owner,{action:"approveFr",revision:1,csrf});
await assert.rejects(translateRich("es",2,{...edition("es"),explanatoryNotes:[]}));
await assert.rejects(translateRich("en",2,{...edition("en"),body:"<script>alert(1)</script>"+edition("en").body}));
await assert.rejects(translateRich("en",2,{...edition("en"),body:edition("fr").body}));
let rev=2;
for(const l of ["en","pl","es"])await commit(await translateRich(l,rev++));
await hit(reader,404);
await hit(studio,303,owner,{action:"publish",revision:5,csrf});
for(const l of ["fr","en","pl","es"]){
 const view=await get(reader+"?lang="+l);
 assert.ok(view.includes("<h2>Section "+l+"</h2>")&&view.includes("Note "+l)&&view.includes("Clip "+l));
}
const v=await request("editorial_verify",{id:post.id});
assert.equal(v.materialized.length,4);assert.equal(v.production,false);
const prior=await translateRich("fr",6,{title:"Nouveau titre"});
const other=await translateRich("fr",6,{title:"Conflit"});
await commit(prior);
await assert.rejects(commit(other));
assert.match(await get(reader),/Titre fr/);
assert.equal((await request("editorial_verify",{id:post.id})).frenchApproved,false);
const backup=await request("editorial_prepare_restore",{id:post.id,revision:7});
await commit(backup);
assert.equal((await request("editorial_get",{id:post.id,lang:"fr"})).title,"Titre fr");
assert.equal((await request("editorial_get_media",{id:post.id,lang:"fr"})).items.length,1);
await hit(studio,303,owner,{action:"withdraw",revision:8,csrf});
await hit(reader,404);
const quote=await request("editorial_light_quote",{title:"Citation",body:"Texte de test",author:"Auteur"});
assert.equal((await commit(quote)).visible,false);
console.log("MCP V2 rich publication, translation gates, stale commit, restoration and withdrawal OK");
assert.equal((await request("editorial_verify_light",{id:post.id,lang:"fr"})).indexed,false);
let next=9;
async function amend(name,args){
 const p=await request(name,{id:post.id,revision:next,...args});
 const result=await commit(p);
 assert.equal(result.revision,++next);assert.equal(result.visible,false);
}
const url="https://media.patrickroziel.com/patrick-roziel/social/test.mp4",posterUrl="https://media.patrickroziel.com/patrick-roziel/social/test.png";
await amend("editorial_set_cover_video",{url,posterUrl});
await amend("editorial_import_url",{item:{id:"video",type:"video",url}});
await amend("editorial_set_video_poster",{mediaId:"video",posterUrl});
await amend("editorial_update_media",{item:{id:"video",type:"video",url,caption:"Nouvelle légende"}});
await amend("editorial_link_preview",{url:"https://example.com/",caption:"Détails"});
await amend("editorial_remove_inline_media",{mediaId:"video"});
const updated=await request("editorial_get",{id:post.id,lang:"fr"});
assert.equal(updated.inlineMedia.length,2);
assert.ok(!updated.body.includes("[[MEDIA:video]]"));
assert.equal(updated.coverVideoPoster,posterUrl);
const file=Buffer.from(image.data,"base64");
const task=await request("editorial_prepare_upload",{id:post.id,revision:next,size:file.length,contentType:"image/png",sha256:sha256(file)});
const assetId=task.assetId;
await assert.rejects(request("editorial_complete_upload",{assetId}));
await assert.rejects(request("editorial_import_file",{assetId,part:0,data:"AA=="}));
await request("editorial_import_file",{assetId,part:0,data:image.data});
await request("editorial_import_file",{assetId,part:0,data:image.data});
const attached=await request("editorial_complete_upload",{assetId});
assert.equal(attached.revision,next+1);
await assert.rejects(request("editorial_complete_upload",{assetId}));
assert.equal((await request("editorial_verify",{id:post.id})).hasDraftCover,true);
await hit(reader+"?cover=1",404);
console.log("MCP V2 media, poster, links, private upload and replay rejection OK");
assert.equal(catalog.length,37);
assert.equal(new Set(catalog.map(t=>t.name)).size,37);
assert.equal((await json(v1,toolList,oldClient.token)).result.tools.length,10);
assert.equal((await json(v2,toolList,two.token)).result.tools.length,16);
assert.equal((await api("editorial_prepare",{lang:"fr",revision:0,changes:edition("fr")},two.token)).isError,true);
const secretDraft=await request("editorial_prepare",{revision:0,lang:"fr",section:"scope",changes:edition("fr")});
assert.equal((await api("editorial_commit",{proposalId:secretDraft.proposalId,contentSha256:secretDraft.contentSha256},two.token)).isError,true);
assert.equal((await json(v1,call("editorial_commit",{proposalId:secretDraft.proposalId,contentSha256:secretDraft.contentSha256}),oldClient.token)).error.code,-32601);
await hit("/preview/"+secretDraft.id,404);
console.log("MCP catalog V2 37, V2 read-only 16, V1 10. Scope and endpoint checks OK");
Object.assign(mode,{OWNER_RELEASES:"yes",STUDIO_CARDS:"1"});
async function discover(endpoint){
 const r=await worker.fetch(new Request(base+endpoint,{method:"POST",body:"{}"}),{AUTH,...mode});
 assert.equal(r.status,401);
 const header=r.headers.get("www-authenticate");
 const metadata=JSON.parse(await get("/.well-known/oauth-protected-resource"+endpoint));
 assert.ok(header.includes('resource_metadata="'+base+'/.well-known/oauth-protected-resource'+endpoint+'"'));
 const scope=header.match(/scope="([^"]+)"/)[1];
 assert.equal(scope,metadata.scopes_supported.join(" "));
 return scope;
}
const requested=await discover(v2);
assert.equal(requested,"editorial:read sandbox:draft editorial:publish");
assert.equal(await discover(v1),"editorial:read sandbox:draft");
const ownerGrant=await authorize(v2,requested);
const who=await api("editorial_identity",{},ownerGrant.token);
assert.ok(who.content[0].text.includes(requested));
const oldGrant=await authorize(v2,"editorial:read sandbox:draft offline_access");
const refresh={resource:base+v2,client_id:oldGrant.client_id,grant_type:"refresh_token",refresh_token:oldGrant.refresh};
const upgrade=await hit(oauth+"token",400,"",{...refresh,scope:requested+" offline_access"});
assert.equal((await upgrade.json()).error,"invalid_scope");
const renewed=await hit(oauth+"token",200,"",refresh);
assert.equal((await renewed.json()).scope,"editorial:read sandbox:draft offline_access");
console.log("Discovery -> consent -> issued scope -> authenticated identity:",requested);
const createdV2=await commit(secretDraft);
const cmd={action:"approveFr",id:createdV2.id,revision:createdV2.revision};
const deny=await api("editorial_request_decision",cmd);
assert.equal(deny.content[0].text,"owner_consent_required");
assert.ok(deny._meta["mcp/www_authenticate"][0].includes('scope="'+requested+'"'));
assert.ok(deny._meta["mcp/www_authenticate"][0].includes('error="insufficient_scope"'));
const ticketResult=await api("editorial_request_decision",cmd,ownerGrant.token);
const {ticket,confirmation}=JSON.parse(ticketResult.content[0].text);
const ok=await api("editorial_confirm_decision",{...cmd,ticket,confirmation},ownerGrant.token);
assert.equal(JSON.parse(ok.content[0].text).frenchApproved,true);
await hit(oauth+"revoke",200,"",ownerGrant);
await json(v2,call("editorial_resume",{id:cmd.id}),ownerGrant.token,401);
console.log("New V2 OAuth grant, old grant denied, confirmation, revocation OK");
