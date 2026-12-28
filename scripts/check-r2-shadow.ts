// Read-only. Run from a private checkout with staging-only S3 credentials.
import {GetObjectCommand,S3Client} from "@aws-sdk/client-s3";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { modules, digest, prefix, restore } from "./modular-v2";
const bucket="patrickroziel-staging-content";
const {CLOUDFLARE_ACCOUNT_ID:account,R2_ACCESS_KEY_ID:accessKeyId,R2_SECRET_ACCESS_KEY:secretAccessKey}=process.env;
assert.equal(process.env.R2_BUCKET_NAME,bucket);
assert.ok(account && /^[0-9a-f]{32}$/.test(account)&&accessKeyId&&secretAccessKey);
const client=new S3Client({endpoint:"https://"+account+".r2.cloudflarestorage.com",region:"auto",credentials:{accessKeyId,secretAccessKey}});
async function read(id:string){
  assert.match(id,/^(?:manifest-)?[a-f0-9]{64}$|^lights-current$/);
  const object=await client.send(new GetObjectCommand({Bucket:bucket,Key:prefix+id}));
  const value=await object.Body?.transformToString();
  assert.ok(value);
  return value;
}
async function run(){
  const data=JSON.parse(readFileSync(process.argv[2],"utf8"));
  const revision=digest(JSON.stringify(data));
  const {entries,revision:remote}=JSON.parse(await read("manifest-"+revision));
  assert.equal(remote,revision);
  const expected=modules(data);
  const hashes=Object.fromEntries([...expected].map(([key,value])=>[key,digest(value)]));
  assert.deepEqual(entries,hashes);
  const lights=JSON.parse(await read("lights-current"));
  assert.equal(lights.revision,revision);
  assert.deepEqual(lights.entries,Object.fromEntries(Object.entries(hashes).filter(([k])=>/^lights\/(fr|en|pl|es)\//.test(k))));
  const unique=[...new Set(Object.values(hashes))];
  const objects=new Map<string,string>();
  async function check(){
    for(let id=unique.pop();id;id=unique.pop()){
      const json=await read(id);
      assert.equal(digest(json),id);
      objects.set(id,json);
    }
  }
  await Promise.all([check(),check(),check(),check()]);
  const restored=restore(new Map(Object.entries(hashes).map(([k,id])=>[k,objects.get(id)!])));
  assert.ok(JSON.stringify(restored).length>0);
  assert.deepEqual(restored,data);
  console.log("Verified",revision,objects.size,expected.size);
}
run().catch(()=>{console.error("R2 parity check failed");process.exitCode=1});
