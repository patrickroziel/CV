/** Owner-authorized maintenance. Never prints content, credentials or tokens. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2Config, r2Client } from "../src/lib/server/json-blob";
import { seal, unseal, sha256 } from "../src/lib/server/editorial/crypto";
import { stableJson } from "../src/lib/server/editorial/fingerprint";
import { publicPortfolio } from "../src/lib/server/portfolio-db";
import type { StoredContent } from "../src/lib/server/portfolio-db";

const PREFIX = "patrick-roziel/stores/";
const SITE = "https://patrickroziel.com";
type RecordCopy = { key: string; etag: string; raw: string; contentType: string; sha256: string };
type Archive = { id: string; createdAt: string; productionCommit: string; publicDataSha256: string; records: RecordCopy[] };
const argumentsMap = new Map<string,string>();
for(let i=2;i<process.argv.length;i+=2)argumentsMap.set(process.argv[i],process.argv[i+1]??"");
const operation = argumentsMap.get("--operation");
const backupId = argumentsMap.get("--backup-id") ?? "";

async function main() {
  if (!["backup", "secure", "verify"].includes(operation ?? "") || !/^[0-9a-f-]{36}$/.test(backupId)) throw new Error("INVALID_OPERATION");
  const key = process.env.EDITORIAL_PRODUCTION_MIGRATION_KEY;
  if (!key || Buffer.from(key,"base64").length !== 32) throw new Error("MIGRATION_KEY_REQUIRED");
  if (process.env.VERCEL_ENV !== "preview" || !process.env.R2_STORE_PREFIX?.startsWith("patrick-roziel/sandbox/")) throw new Error("ISOLATED_MAINTENANCE_RUNNER_REQUIRED");
  if (new URL(process.env.R2_PUBLIC_URL ?? "").origin !== "https://media.patrickroziel.com") throw new Error("WRONG_MEDIA_ORIGIN");
  const config = r2Config(); if (!config) throw new Error("R2_CONFIGURATION_REQUIRED");
  const client = r2Client(config);
  const oldKey = process.env.EDITORIAL_CRYPTO_KEY;
  process.env.EDITORIAL_CRYPTO_KEY = key; // This process only, never the deployed Preview API.
  const archiveKey = (id: string) => `patrick-roziel/backups/editorial-security/${id}.json`;
  const get = async (objectKey: string) => {
    const object = await client.send(new GetObjectCommand({ Bucket:config.bucket, Key:objectKey }));
    const raw = await object.Body!.transformToString();
    assert.ok(object.ETag);
    return { key:objectKey, etag:object.ETag, raw, contentType:object.ContentType ?? "application/json", sha256:sha256(raw) };
  };
  const readArchive = async (id: string) => unseal<Archive>(JSON.parse((await get(archiveKey(id))).raw),archiveKey(id));
  const publicData = async () => {
    const response=await fetch(`${SITE}/api/portfolio?security_verify=${Date.now()}`,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error("PUBLIC_API_UNAVAILABLE");
    const result=await response.json() as {data:StoredContent["data"]};
    return result.data;
  };
  const backup = async (id: string) => {
    const listed=await client.send(new ListObjectsV2Command({Bucket:config.bucket,Prefix:PREFIX,MaxKeys:100}));
    if(listed.IsTruncated || !listed.Contents?.length)throw new Error("STORE_INVENTORY_INCOMPLETE");
    const keys=listed.Contents.map((o)=>o.Key!).filter((k)=>/^patrick-roziel\/stores\/[a-zA-Z0-9_-]+\.json$/.test(k));
    if(!keys.includes(`${PREFIX}portfolio.json`))throw new Error("LIVE_PORTFOLIO_MISSING");
    const records:RecordCopy[]=[];
    for(const objectKey of keys)records.push(await get(objectKey));
    const archive:Archive={id,createdAt:new Date().toISOString(),productionCommit:"121ff80c28a77471cea56b350afb9ef59a86036d",publicDataSha256:sha256(stableJson(await publicData())),records};
    await client.send(new PutObjectCommand({Bucket:config.bucket,Key:archiveKey(id),Body:JSON.stringify(seal(archive,archiveKey(id))),ContentType:"application/json",CacheControl:"no-store",IfNoneMatch:"*"}));
    assert.deepEqual(await readArchive(id),archive);
    console.log(JSON.stringify({operation:"backup",verified:true,backupId:id,objects:records.length}));
    return archive;
  };
  try {
    if(operation === "backup") { await backup(backupId); return; }
    const original=await readArchive(backupId);
    if(operation === "secure") {
      const readiness=await fetch(`${SITE}/api/editorial/readiness?security_verify=${Date.now()}`,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
      if(!readiness.ok || (await readiness.json() as {storageFormat?:string}).storageFormat!=="pr-aes256gcm-v1")throw new Error("DEPLOY_COMPATIBLE_READER_FIRST");
      // Capture any changes since the initial backup, before the first live PUT.
      const cutover=await backup(randomUUID());
      for(const record of cutover.records){
        const parsed=JSON.parse(record.raw);
        if(parsed.encrypted === "pr-aes256gcm-v1") { unseal(parsed,record.key); continue; }
        await client.send(new PutObjectCommand({Bucket:config.bucket,Key:record.key,Body:JSON.stringify(seal(parsed,record.key)),ContentType:"application/json",CacheControl:"no-store",IfMatch:record.etag}));
        assert.equal(stableJson(unseal(JSON.parse((await get(record.key)).raw),record.key)),stableJson(parsed));
      }
      console.log(JSON.stringify({operation:"secure",verified:true,initialBackupId:original.id,cutoverBackupId:cutover.id,objects:cutover.records.length,contentChanges:0}));
    }
    const latest=await get(`${PREFIX}portfolio.json`);
    const stored=unseal<StoredContent>(JSON.parse(latest.raw),latest.key);
    const apiData=await publicData();
    assert.equal(stableJson(apiData),stableJson(publicPortfolio(stored.data)));
    let protectedObjects=0;
    for(const record of original.records){
      const current=JSON.parse((await get(record.key)).raw);
      assert.equal(current.encrypted,"pr-aes256gcm-v1");
      const direct=await fetch(`${process.env.R2_PUBLIC_URL}/${record.key}?security_verify=${Date.now()}`,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
      if(direct.ok){const exposed=await direct.json() as {encrypted?:string;data?:unknown;likes?:unknown};assert.equal(exposed.encrypted,"pr-aes256gcm-v1");assert.equal(exposed.data,undefined);assert.equal(exposed.likes,undefined);}
      else assert.ok([403,404].includes(direct.status));
      protectedObjects++;
    }
    const drafts=(stored.data.socialPosts??[]).filter((p)=>p.visible===false);
    const wip=(stored.data.socialPosts??[]).filter((p)=>p.visible!==false&&p.contentHidden);
    assert.ok(drafts.every((p)=>!apiData.socialPosts.some((q)=>q.id===p.id)));
    assert.ok(wip.every((p)=>!JSON.stringify(apiData.socialPosts.find((q)=>q.id===p.id)?.description??{}).replace(/[{}\s]/g,"")));
    console.log(JSON.stringify({operation:"verify",verified:true,protectedObjects,draftsChecked:drafts.length,wipChecked:wip.length,publicProjectionMatches:true,initialPublicDataUnchanged:sha256(stableJson(apiData))===original.publicDataSha256}));
  } finally { if(oldKey===undefined)delete process.env.EDITORIAL_CRYPTO_KEY;else process.env.EDITORIAL_CRYPTO_KEY=oldKey; }
}
main().catch((error:unknown)=>{const e=error as {name?:string;message?:string;$metadata?:{httpStatusCode?:number}};console.error(JSON.stringify({operation,verified:false,error:e.name,reason:/^[A-Z_]+$/.test(e.message??"")?e.message:undefined,status:e.$metadata?.httpStatusCode}));process.exitCode=1;});
