/** Run ONLY in an isolated Vercel Preview. No production credentials leave Vercel. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { readJsonBlobVersioned, writeJsonBlob, r2Client, r2Config } from "../src/lib/server/json-blob";
import { EditorialService } from "../src/lib/server/editorial/service";
import { versionOf } from "../src/lib/server/editorial/model";
import type { Principal } from "../src/lib/server/editorial/config";
import type { StoredContent } from "../src/lib/server/portfolio-db";
import type { PortfolioData } from "../src/lib/types";
import { prepareUpload, completeUpload } from "../src/lib/server/editorial/media";
import { storePrivateAsset, readPrivateAsset, readPrivateAssetBytes } from "../src/lib/server/editorial/private-assets";

async function main() {
  const prefix=process.env.R2_STORE_PREFIX??"";
  if(process.env.VERCEL_ENV!=="preview" || !/^patrick-roziel\/sandbox\/[a-zA-Z0-9_-]+$/.test(prefix) || !process.env.EDITORIAL_CRYPTO_KEY)
    throw new Error("Refus : ce test exige un Preview, une clé dédiée et un espace R2 sandbox.");
  const conf=r2Config();if(!conf)throw new Error("R2 non configuré.");
  let current=await readJsonBlobVersioned<StoredContent>("portfolio");
  if(!current){
    // Seed only what is already public, never drafts, reactions, OAuth or secrets.
    const response=await fetch("https://patrickroziel.com/api/portfolio",{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error("Snapshot PUBLIC indisponible.");
    const {data}=await response.json() as {data:PortfolioData};
    if(!Array.isArray(data.socialPosts))throw new Error("Snapshot public invalide.");
    await writeJsonBlob("portfolio",{revision:1,savedAt:Date.now(),writeSeq:0,data} satisfies StoredContent,{etag:null});
    current=await readJsonBlobVersioned<StoredContent>("portfolio");
  }
  const service=new EditorialService({read:readJsonBlobVersioned,write:(key,value,etag)=>writeJsonBlob(key,value,{etag})});
  const owner:Principal={subject:"307225840",clientId:"isolated-build-test",scopes:["editorial:read","editorial:write","editorial:publish","editorial:restore","editorial:media"]};
  const id="6beea5f1-4e29-4d51-9dfe-b6965cc5ed77";
  let post=current!.value.data.socialPosts.find((p)=>p.id===id);
  if(!post){
    const plan=await service.prepare(owner,{operation:"create",id,section:"notes",status:"draft",changes:{title:"TEST ÉDITORIAL ISOLÉ",description:"<p>Version initiale du test isolé.</p>",category:"Essais"}});
    await service.commit(owner,{planId:plan.planId,contentSha256:plan.contentSha256,requestId:randomUUID()});
    post=(await service.current()).value.data.socialPosts.find((p)=>p.id===id)!;
  }
  const initial=post;
  const plan=await service.prepare(owner,{operation:"update",id,expectedVersion:versionOf(post),status:"wip",changes:{description:"<p>Texte validé du test R2 : <strong>gras</strong> et <em>italique</em>.</p>"}});
  const args={planId:plan.planId,contentSha256:plan.contentSha256,requestId:randomUUID()};
  const receipt=await service.commit(owner,args);assert.equal(receipt.storageVerified,true);
  assert.equal((await service.commit(owner,args)).replayed,true);
  const backup=await r2Client(conf).send(new GetObjectCommand({Bucket:conf.bucket,Key:`${prefix}/editorial-backup-${receipt.backupId}.json`}));
  const raw=await backup.Body!.transformToString();assert.equal(JSON.parse(raw).encrypted,"pr-aes256gcm-v1");assert.ok(!raw.includes("TEST ÉDITORIAL"));
  const restore=await service.prepareRestore(owner,{backupId:receipt.backupId,expectedVersion:receipt.version});
  await service.commit(owner,{planId:restore.planId,contentSha256:restore.contentSha256,requestId:randomUUID()});
  const final=(await service.current()).value;
  assert.deepEqual(final.data.socialPosts.find((p)=>p.id===id),initial);
  // All real publications are compared with their original values, byte for byte.
  assert.deepEqual(final.data.socialPosts.filter((p)=>p.id!==id),current!.value.data.socialPosts.filter((p)=>p.id!==id));
  // Enable media writes only inside this isolated test process. The deployed
  // Preview API retains EDITORIAL_WRITES_ENABLED=false in Vercel configuration.
  const previous=process.env.EDITORIAL_WRITES_ENABLED;
  process.env.EDITORIAL_WRITES_ENABLED="true";
  try{
    const image=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=","base64");
    const upload=await prepareUpload(owner,{name:"isolated-test.png",contentType:"image/png",size:image.length});
    const sent=await fetch(upload.uploadUrl,{method:"PUT",headers:upload.headers,body:image,signal:AbortSignal.timeout(15000)});
    assert.ok(sent.ok,"signed upload must succeed");
    const media=await completeUpload(owner,upload.assetId);assert.equal(media.verified,true);
    assert.ok(media.url.includes(`${prefix}/media/`));
    const overwrite=await fetch(upload.uploadUrl,{method:"PUT",headers:upload.headers,body:image,signal:AbortSignal.timeout(15000)});
    assert.equal(overwrite.status,412,"existing media cannot be overwritten");
    const imported=await storePrivateAsset(owner,{bytes:image,name:"private-test.png",mime:"image/png",fileId:"isolated-private-image-v1"});
    const privateAsset=await readPrivateAsset(imported.assetId);assert.ok(privateAsset);
    const rawAsset=await r2Client(conf).send(new GetObjectCommand({Bucket:conf.bucket,Key:privateAsset.key}));
    assert.notDeepEqual(await rawAsset.Body!.transformToByteArray(),image);
    assert.deepEqual(await readPrivateAssetBytes(privateAsset),image);
    const duplicate=await storePrivateAsset(owner,{bytes:image,name:"private-test.png",mime:"image/png",fileId:"isolated-private-image-v1"});
    assert.equal(duplicate.replayed,true);assert.equal(duplicate.assetId,imported.assetId);
    console.log(JSON.stringify({privateAssetTest:true,id:imported.assetId,filename:"private-test.png",encrypted:true,bytesVerified:true,idempotent:true}));
  }finally{if(previous===undefined)delete process.env.EDITORIAL_WRITES_ENABLED;else process.env.EDITORIAL_WRITES_ENABLED=previous;}
  console.log("Isolated R2 check passed: encrypted backup, exact text, idempotent retry, targeted restore, immutable signed media upload, all original publications unchanged.");
}
main().catch((error:unknown)=>{
  const e=error as {name?:string;actual?:unknown;$metadata?:{httpStatusCode?:number}};
  console.error("Isolated R2 check failed. No production store was targeted.",JSON.stringify({error:e.name,status:e.$metadata?.httpStatusCode,actual:typeof e.actual==="number"?e.actual:undefined}));
  process.exitCode=1;
});
