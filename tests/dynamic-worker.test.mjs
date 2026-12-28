import test from "node:test";
import assert from "node:assert/strict";
import worker from "../scripts/dynamic-worker.mjs";

const hash="a".repeat(64);
const prefix="patrick-roziel/sandbox/projection-v2/";
const fetchPath=(path,env,method="GET")=>worker.fetch(new Request("https://example.test"+path,{method}),env);

test("only Lights pages can access the sandbox binding",async()=>{
  let reads=0;
  const env={SHADOW:{get:async k=>{
    reads++;
    if(k===prefix+"lights-current")return {json:async()=>({revision:"v1",entries:{"lights/fr/1":hash}})};
    assert.equal(k,prefix+hash);
    return {body:"[]",size:2};
  }}};
  for(const path of ["/api/modules/common","/api/modules/lights/own","/api/modules/lights/fr/-1","/api/modules/lights/fr/1/details","/api/backoffice/content","/api/portfolio"])
    assert.equal((await fetchPath(path,env)).status,404);
  assert.equal((await fetchPath("/api/modules/lights/fr/1",env,"PUT")).status,405);
  assert.equal(reads,0);
  const result=await fetchPath("/api/modules/lights/fr/1",env);
  assert.equal(await result.text(),"[]");
  assert.equal(result.headers.get("X-Shadow-Revision"),"v1");
  assert.equal(reads,2);
  assert.equal((await fetchPath("/api/modules/lights/fr/9",env)).status,404);
  assert.equal((await fetchPath("/api/modules/lights/fr/1",{SHADOW:{get:async()=>null}})).status,503);
});
test("photo fallback only accepts existing R2 public paths",async()=>{
  const src="https://media.patrickroziel.com/patrick-roziel/image.jpg";
  assert.equal((await fetchPath("/api/media/photo?src="+encodeURIComponent(src),{})).headers.get("location"),src);
  assert.equal((await fetchPath("/api/media/photo?src=https://example.test/picture.jpg",{})).status,404);
});