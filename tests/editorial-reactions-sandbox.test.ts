import test from "node:test";
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {S3Client,GetObjectCommand,PutObjectCommand} from "@aws-sdk/client-s3";
import {readJsonBlob, r2Config} from "../src/lib/server/json-blob";
import {updateLike,readLikes,addComment,publicComments,moderateComment,visitorHash} from "../src/lib/server/post-likes";

test("Sandbox encrypted likes, moderation, revocation and concurrent writer",async t=>{
 const old={...process.env};
 t.after(()=>{process.env=old});
 Object.assign(process.env,{CLOUDFLARE_MIGRATION:"1",R2_BUCKET_NAME:"forbidden",CLOUDFLARE_ACCOUNT_ID:"invalid",R2_ACCESS_KEY_ID:"invalid",R2_SECRET_ACCESS_KEY:"invalid",R2_STORE_PREFIX:"patrick-roziel/sandbox/test",EDITORIAL_CRYPTO_KEY:randomBytes(32).toString("base64")});
 assert.equal(r2Config(),null);
 process.env.R2_BUCKET_NAME="patrickroziel-staging-content";
 let bytes="",version=0,conflict=true;
 t.mock.method(S3Client.prototype,"send",async(cmd:any)=>{
   assert.equal(cmd.input.Bucket,"patrickroziel-staging-content");
   assert.equal(cmd.input.Key,"patrick-roziel/sandbox/test/reactions.json");
   if(cmd instanceof GetObjectCommand){
     if(!version)throw Object.assign(Error(),{name:"NoSuchKey"});
     return {ETag:String(version),Body:{transformToString:async()=>bytes}};
   }
   assert.ok(cmd instanceof PutObjectCommand);
   if(version)assert.equal(cmd.input.IfMatch,String(version));
   else assert.equal(cmd.input.IfNoneMatch,"*");
   if(conflict){conflict=false;throw Object.assign(Error(),{$metadata:{httpStatusCode:412}})}
   bytes=String(cmd.input.Body);
   version++;
   return {};
 });
 const id=crypto.randomUUID(),hash=visitorHash(id,randomBytes(32).toString("hex"));
 await updateLike(id,hash,true);
 await updateLike(id,hash,true);
 assert.deepEqual(await readLikes(id,hash),{count:1,liked:true});
 await updateLike(id,hash,false);
 assert.equal((await readLikes(id,hash)).count,0);
 await addComment(id,"Test","private pending message",hash);
 assert.ok(!bytes.includes("private pending message")&&!bytes.includes(hash));
 assert.deepEqual(await publicComments(id),[]);
 const row=(await readJsonBlob<{comments:{id:string}[]}>("reactions"))!.comments[0];
 await moderateComment(row.id,"approve");
 assert.equal((await publicComments(id)).length,1);
 await moderateComment(row.id,"reject");
 assert.deepEqual(await publicComments(id),[]);
});
