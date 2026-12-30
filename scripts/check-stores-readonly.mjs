// Offline module, no endpoint. No writes or export. Use only in an explicitly
// approved environment with its own existing key and access to private R2.
import {createDecipheriv,createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
const prefix="patrick-roziel/backups/editorial-security/";
const current="patrick-roziel/stores/reactions.json";
const digest=s=>createHash("sha256").update(s).digest("hex");
function requireValid(value){if(!value)throw Error("Check failed")}
function open(key,context,value){
 const v=JSON.parse(value);
 requireValid(v.encrypted==="pr-aes256gcm-v1"&&Buffer.from(v.iv,"base64").length===12&&Buffer.from(v.tag,"base64").length===16);
 const aes=createDecipheriv("aes-256-gcm",key,Buffer.from(v.iv,"base64"),{authTagLength:16});
 aes.setAAD(Buffer.from(context));
 aes.setAuthTag(Buffer.from(v.tag,"base64"));
 const data=Buffer.concat([aes.update(Buffer.from(v.ciphertext,"base64")),aes.final()]);
 try{return JSON.parse(data.toString("utf8"))}finally{data.fill(0)}
}
export async function inspect(key,archives,get){
 requireValid(key.length===32&&archives.length===3&&new Set(archives).size===3);
 requireValid(archives.every(k=>k.startsWith(prefix)&&/^[a-f0-9-]{36}\.json$/.test(k.slice(prefix.length))));
 const results=[];
 for(const path of [...archives.sort(),current]){
   const raw=await get(path);
   try{
     const obj=open(key,path,raw);
     if(path===current){
       requireValid(Array.isArray(obj.comments)&&Array.isArray(obj.likes)&&Number.isSafeInteger(obj.revision));
       results.push({authenticated:true,valid:true});
     }else{
       requireValid(prefix+obj.id+".json"===path&&Array.isArray(obj.records)&&obj.records.length>0);
       requireValid(obj.records.every(rec=>typeof rec.raw==="string"&&digest(rec.raw)===rec.sha256));
       results.push({authenticated:true,valid:true,hasReactions:obj.records.some(r=>r.key===current)});
     }
   }catch{results.push({valid:false})}
 }
 return {archives:results.slice(0,-1),reactions:results.at(-1)};
}
async function run(){
 const env=process.env;
 const preview=env.VERCEL_ENV==="preview"&&env.VERCEL_GIT_COMMIT_REF==="codex/editorial-mcp";
 requireValid(preview||env.VERCEL_ENV==="production");
 requireValid(env.R2_BUCKET_NAME==="patrickroziel-media"&&/^[a-f0-9]{32}$/.test(env.CLOUDFLARE_ACCOUNT_ID));
 const key=Buffer.from((preview?env.EDITORIAL_PRODUCTION_MIGRATION_KEY:env.EDITORIAL_CRYPTO_KEY)||"","base64");
 try{
   requireValid(key.length===32);
   const {S3Client,ListObjectsV2Command,GetObjectCommand}=await import("@aws-sdk/client-s3");
   const client=new S3Client({region:"auto",endpoint:"https://"+env.CLOUDFLARE_ACCOUNT_ID+".r2.cloudflarestorage.com",credentials:{accessKeyId:env.R2_ACCESS_KEY_ID,secretAccessKey:env.R2_SECRET_ACCESS_KEY},maxAttempts:1});
   const Bucket=env.R2_BUCKET_NAME;
   const list=await client.send(new ListObjectsV2Command({Bucket,Prefix:prefix,MaxKeys:4}));
   requireValid(!list.IsTruncated);
   const report=await inspect(key,list.Contents.map(o=>o.Key),async Key=>{
     const response=await client.send(new GetObjectCommand({Bucket,Key}));
     requireValid(response.ContentLength>0&&response.ContentLength<2000000);
     return response.Body.transformToString();
   });
   console.log(JSON.stringify(report));
 }finally{key.fill(0)}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 run().catch(()=>{console.error("Private verification unavailable");process.exitCode=1});
}
