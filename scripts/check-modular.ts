import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { modules, restore, digest, prefix, pageSize } from "../scripts/modular-v2";
import { collectLightCards } from "../src/lib/lights";
import { getL } from "../src/lib/i18n-content";
const data=JSON.parse(readFileSync(process.argv[2],"utf8"));
const files=modules(data);
assert.deepEqual(restore(files),data);
for(const lang of ["fr","en","pl","es"] as const){
  const expected=collectLightCards({posts:data.socialPosts,projects:data.projects,features:data.featureVideos,showreel:data.mainShowreel,notes:data.lightNotes,titleOf:(v,f)=>getL(v,lang).trim()||f});
  const pages=Array.from({length:Math.ceil(expected.length/pageSize)},(_,i)=>JSON.parse(files.get("lights/"+lang+"/"+i)!));
  assert.deepEqual(pages.flat(),JSON.parse(JSON.stringify(expected)));
  console.log(lang,files.get("lights/"+lang+"/index"));
}
const entries=Object.fromEntries([...files].map(([key,json])=>[key,digest(json)]));
const objects=new Map([...files.values()].map(json=>[prefix+digest(json),json]));
console.log("Parity",files.size,objects.size);
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify({entries,objects:[...objects]}),{mode:0o600});