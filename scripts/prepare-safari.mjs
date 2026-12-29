import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
const read=name=>readFileSync(new URL(name,import.meta.url),"utf8").trim();
const digest=s=>createHash("sha256").update(s).digest("hex");
for(const file of ["continuity.test","safari-lab.test","continuity-safari-candidate.test","veto.test"]){
 execFileSync(process.execPath,[new URL(file+".mjs",import.meta.url).pathname],{stdio:"inherit"});
}
const old=read("continuity-worker.mjs"),lab=read("safari-lab.mjs"),candidate=read("continuity-safari-candidate.mjs");
const line=(s,part)=>s.split("\n").find(x=>x.includes(part));
assert.equal(line(old,"url.protocol"),line(candidate,"url.protocol"));
assert.equal(line(old,"const preview="),line(candidate,"const preview="));
assert.equal(line(lab,"next-router-prefetch"),line(candidate,"next-router-prefetch"));
assert.equal(line(old,"if(asset)"),line(candidate,"if(asset)"));
assert.ok(!candidate.includes("Server-Timing"));
console.log(JSON.stringify({
 target:"patrickroziel-continuity",expectedVersion:"9b68ed95-088a-43d6-ba52-a4b18b3a8e25",
 activeCodeSha256:digest(old),candidateCodeSha256:digest(candidate),labCodeSha256:digest(lab),
 metadata:{main_module:"index.mjs",compatibility_date:"2026-06-12",bindings:[
  ...Object.entries({SITE:"dynamic-sandbox",VAULT:"media-sandbox",ARCHIVE:"migration"}).map(([name,suffix])=>({name,type:"service",service:"patrickroziel-"+suffix})),
  {name:"DOMAIN_APPROVED",type:"plain_text",text:"yes"}]}
},null,2));
