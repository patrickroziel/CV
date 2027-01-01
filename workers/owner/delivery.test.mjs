import {readFileSync} from "node:fs";
// Optionally exercise real JPEGs exported by the Studio browser renderer.
const cardDir=process.env.CARD_TEST_DIR;
import {release} from "../../scripts/seo-approved.mjs";
import {delivery} from "./delivery.mjs";
import gateway from "../../scripts/domain-publications.mjs";
import assert from "node:assert/strict";
import {workspace} from "./workspace.mjs";
import {sha256} from "./crypto.mjs";
const data=new Map(),store={read:k=>structuredClone(data.get(k)),write(k,value,e){assert.equal(data.get(k)?.etag??null,e);data.set(k,{value:structuredClone(value),etag:crypto.randomUUID()})}};
const owner={},base="https://test.invalid";
const w=workspace({cardsEnabled:!!cardDir,base,sessionKey:"test",admin:async()=>true,store,esc:s=>s,go:()=>true});
const api=(n,a)=>w.v2("editorial_"+n,a,["editorial:read","sandbox:draft"]);
async function prepare(lang,revision,id){
 const {proposalId,contentSha256}=await api("prepare",{lang,...(id?{id}:{}),revision,changes:{title:"Title "+lang,body:"<h2>Section "+lang+"</h2>"}});
 return api("commit",{proposalId,contentSha256});
}
const {id}=await prepare("fr",0);
const url=new URL(base+"/studio?id="+id);
const act=(action,revision)=>{
 const fields={action,revision:String(revision),csrf:sha256("studio:test")};
 if(cardDir&&action==="publish"){
   const form=new FormData();
   for(const [k,v] of Object.entries(fields))form.set(k,v);
   for(const [i,l] of ["fr","en","pl","es"].entries())form.set("card_"+l,new Blob([readFileSync(cardDir+"/card"+i+".jpg")],{type:"image/jpeg"}),l+".jpg");
   return w.route(new Request(url,{method:"POST",headers:{origin:base},body:form}),url);
 }
 const body=new URLSearchParams(fields);
 return w.route(new Request(url,{method:"POST",headers:{origin:base,"content-length":String(body.toString().length)},body}),url);
};
const env={SEO_RELEASE:release,SITE:{fetch:async url=>url.endsWith("/release.json")?Response.json({commit:release}):new Response(null,{status:404})},DOMAIN_APPROVED:"yes",VAULT:{fetch:()=>Response.json({ready:true})},PUBLISHER:{fetch:path=>delivery(new Request(path),owner,store)}};
const get=(p,method="GET")=>gateway.fetch(new Request("https://patrickroziel.com"+p,{method}),env);
const idx="/api/publications/fr/index";
assert.equal((await get(idx)).status,404);
env.PUBLICATIONS_ENABLED="yes";
assert.equal((await get(idx)).status,404);
owner.DOMAIN_PUBLICATIONS=id;
assert.equal((await (await get(idx)).json()).entries.length,0);
const feed=async(section,page=0,lang="fr")=>(await get("/api/publications/"+lang+"/feed/"+section+"/"+page)).json();
assert.equal((await feed("notes")).total,0);
assert.equal((await api("verify",{id})).reviewTestCards,null);
await act("approveFr",1);
for(const [i,l] of ["en","pl","es"].entries())await prepare(l,i+2,id);
await w.call("sandbox_cover",{id,revision:5,data:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="},["sandbox:draft"]);
if(cardDir){
 const check=await api("verify",{id});
 assert.deepEqual(Object.keys(check.privatePreviews),["fr","en","pl","es"]);
 assert.equal(check.reviewTestCards,base+"/studio?id="+id+"&cards=1&revision=6");
 const stale=new URL(check.reviewTestCards.replace("revision=6","revision=5"));
 await assert.rejects(w.route(new Request(stale),stale),/conflict/);
}
await act("publish",6);
assert.equal((await feed("notes")).total,0);
assert.equal((await (await get(idx)).json()).entries.length,0);
for(const suffix of [id+"/7/page",id+"/7/cover","resolve/notes/title-fr"]){
 assert.equal((await get("/api/publications/fr/"+suffix)).status,404);
}
env.PUBLICATION_HTML_READY=id+"@7";
const sitemap=async()=> (await get("/sitemap.xml")).text();
assert.equal(((await sitemap()).match(/<loc>/g)||[]).length,261);
const search=async()=> (await get("/api/publications/es/search")).json();
assert.equal((await search())[0].title,"Title es");
assert.equal((await search())[0].fields[2].text,"Section es");
let row;
for(const l of ["en","pl","es","fr"]){
 const index=await (await get("/api/publications/"+l+"/index")).json();
 row=index.entries[0];
 const route="/api/publications/"+l+"/resolve/notes/title-"+l;
 const cards=await feed("notes",0,l);
 assert.equal(cards.items[0].id,id);
 assert.equal(cards.items[0].path,row.path);
 assert.equal(cards.items[0].alternates,undefined);
 assert.equal(cards.next,null);
 const page=await (await get(route)).json();
 assert.equal(page.path,(l==="en"?"":"/"+l)+"/notes/title-"+l);
 const doc=await get(page.path);
 assert.equal(doc.status,200);
 assert.equal(doc.headers.get("content-language"),l);
 const html=await doc.text();
 if(cardDir){
   assert.ok(html.includes('property="og:image" content="https://patrickroziel.com'+row.card+'"'));
   assert.ok(html.includes('name="twitter:image" content="https://patrickroziel.com'+row.card+'"'));
   const r=await get(row.card);
   assert.equal(r.status,200);
   assert.deepEqual(Buffer.from(await r.arrayBuffer()),readFileSync(cardDir+"/card"+["fr","en","pl","es"].indexOf(l)+".jpg"));
 }
 assert.ok(html.includes('rel="canonical" href="https://patrickroziel.com'+page.path+'"'));
 assert.equal((html.split("</head>")[0].match(/rel="alternate"/g)||[]).length,4);
 assert.equal((html.split("<body")[1].split("<script")[0].match(/aria-current="page"/g)||[]).length,1);
 assert.ok(html.includes('class="chapter-title-row"')&&html.includes('lang="'+l+'" aria-label='));
 assert.ok(html.includes("Section "+l)&&html.includes(row.cover));
 assert.equal((await (await get(page.path,"HEAD")).text()),"");
 assert.equal(page.alternates.pl,"/pl/notes/title-pl");
 assert.ok(page.html.includes("Section "+l));
 assert.equal((await get(route+"-missing")).status,404);
 assert.equal(index.lights.length,1);
 assert.ok((await (await get(row.page)).json()).html.includes("Section "+l));
 assert.equal((await get(row.cover)).status,200);
}
assert.equal((await get(idx,"POST")).status,405);
assert.equal((await feed("lights")).items[0].cover,row.cover);
assert.equal((await feed("scope")).total,0);
assert.deepEqual((await feed("notes",1)).items,[]);
await act("revokeCover",7);
if(cardDir){
 assert.equal((await get(row.card)).status,404);
 assert.equal((await get(row.card.replace("/7/","/8/"))).status,404);
}
assert.equal((await get(row.path)).status,404);
assert.equal(((await sitemap()).match(/<loc>/g)||[]).length,257);
assert.equal((await search()).length,0);
env.PUBLICATION_FOLLOW_IDS=id;
assert.equal((await get(row.path)).status,200);
assert.ok(!(await (await get(row.path)).text()).includes(row.cover));
assert.equal(((await sitemap()).match(/<loc>/g)||[]).length,261);
assert.equal((await feed("lights")).total,0);
assert.equal((await feed("notes")).items[0].cover,null);
assert.equal((await get(row.cover)).status,404);
assert.equal((await get(row.page)).status,404);
assert.equal((await (await get(idx)).json()).lights.length,0);
const doc=data.get("studio-active").value.docs[id].published;
const saved=doc.versions.fr.slug;
doc.versions.fr.slug="chapitre-1-avec-quoi-commence-t-on-dans-la-vie";
assert.equal((await (await get(idx)).json()).entries.length,0);
assert.equal((await get("/api/publications/en/resolve/notes/title-en")).status,404);
doc.versions.fr.slug=saved;
await act("withdraw",8);
assert.equal(((await sitemap()).match(/<loc>/g)||[]).length,257);
assert.equal((await get(row.path)).status,404);
assert.equal((await search()).length,0);
assert.equal((await feed("notes")).total,0);
assert.equal((await get("/api/publications/es/resolve/notes/title-es")).status,404);
assert.equal((await (await get(idx)).json()).entries.length,0);
env.VAULT.fetch=()=>Response.json({ready:false});
assert.equal((await get(idx)).status,503);
console.log("Domain bridge 4 languages, draft exclusion, index, cover, withdrawal, vault OK");
