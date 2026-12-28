import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import sharp from "sharp";
import {EditorialService} from "../src/lib/server/editorial/service";
import {remoteLabStore} from "../src/lib/server/editorial/remote-lab";
import {publishShadow} from "../src/lib/server/shadow-publish";
import {versionOf} from "../src/lib/server/editorial/model";
import type {Principal} from "../src/lib/server/editorial/config";
import type {StoredContent} from "../src/lib/server/portfolio-db";

async function run(){
 const id=randomUUID();
 const base="https://patrickroziel-editorial-lab.patrickroziel.workers.dev";
 const url=base+"/v1/"+id+"/";
 process.env.R2_PUBLIC_URL=base;
 const raw=remoteLabStore(id);
 const store:typeof raw={
   read:raw.read,
   async write(key,value,etag){
     await raw.write(key,value,etag);
     if(key!=="portfolio")return;
     const latest=(await raw.read<StoredContent>("portfolio"))!;
     const data=latest.value.data;
     const changes=await publishShadow({
       current:()=>raw.read("shadow-current"),
       create:async(k,v)=>{
         const name="shadow-"+k;
         try{await raw.write(name,v,null)}
         catch(e){const previous=await raw.read(name);if(!previous||JSON.stringify(previous.value)!==JSON.stringify(v))throw e}
       },
       activate:async(m,e)=>{
         if((await raw.read("portfolio"))?.etag!==latest.etag)throw Error("superseded");
         await raw.write("shadow-current",m,e);
       }
     },{...data,socialPosts:data.socialPosts.filter(p=>p.visible===true&&!p.contentHidden)},latest.value.revision);
     console.log("REMOTE_MODULES",latest.value.revision,changes.length);
   }
 };
 const owner:Principal={subject:"307225840",clientId:"sandbox-service-test",scopes:["editorial:read","editorial:write","editorial:publish","editorial:restore","editorial:media"]};
 const service=new EditorialService(store);
 const image=async(background:string)=>(await sharp({create:{width:8,height:8,channels:3,background}}).png().toBuffer()).toString("base64");
 const a=await image("#235577"),b=await image("#774433");
 await Promise.all([raw.write("cover-a",a,null),raw.write("cover-b",b,null)]);
 await raw.write("portfolio",{revision:1,savedAt:Date.now(),writeSeq:1,data:{socialPosts:[],projects:[],featureVideos:[],lightNotes:[],profile:{name:"Test"}}},null);
 const commit=async(plan:{planId:string;contentSha256:string})=>{
    const args={planId:plan.planId,contentSha256:plan.contentSha256,requestId:randomUUID()};
    const receipt=await service.commit(owner,args);
    assert.ok(receipt.storageVerified);
    assert.equal((await service.commit(owner,args)).replayed,true);
    return receipt;
 };
 async function check(name:string,expected?:string){
   const r=await fetch(url+name,{headers:{authorization:"Bearer "+process.env.LAB_READER},redirect:"error",signal:AbortSignal.timeout(30000)});
   assert.equal(r.status,expected?200:404);
   if(expected&&name==="catalog")assert.equal((await r.json()).id,id);
   else if(expected)assert.equal(Buffer.from(await r.arrayBuffer()).toString("base64"),expected);
 }
 const created=await commit(await service.prepare(owner,{operation:"create",section:"notes",id,status:"published",changes:{category:"Livre",title:{fr:"Chapitre test",en:"Test chapter"},description:{fr:"<p>Version initiale.</p>",en:"<p>Original.</p>"},bookCoverUrl:url+"cover-a",coverSource:"cloudflare"}}));
 await Promise.all([check("catalog","yes"),check("cover-a",a),check("cover-b")]);
 const edit=await commit(await service.prepare(owner,{operation:"update",id,expectedVersion:created.version,changes:{description:{fr:"<p>Version corrigée.</p>"},bookCoverUrl:url+"cover-b"}}));
 await Promise.all([check("cover-a"),check("cover-b",b)]);
 const restored=await commit(await service.prepareRestore(owner,{backupId:edit.backupId,expectedVersion:edit.version,fields:["bookCoverUrl"]}));
 await Promise.all([check("cover-a",a),check("cover-b"),check("catalog","yes")]);
 const post=(await service.current()).value.data.socialPosts[0];
 assert.equal(versionOf(post),restored.version);
 assert.equal((post.description as any).fr,"<p>Version corrigée.</p>");
 assert.equal((post.description as any).en,"<p>Original.</p>");
 await commit(await service.prepare(owner,{operation:"update",id,expectedVersion:restored.version,status:"draft",changes:{}}));
 await Promise.all([check("cover-a"),check("cover-b"),check("catalog")]);
 console.log("REMOTE_CHAPTER_OK",id);
}
run().catch(e=>{console.error("REMOTE_CHAPTER_FAILED",e.code,String(e.message).slice(0,200),e.stack?.split("\n").filter((s:string)=>s.includes(" at ")).slice(0,3));process.exitCode=1});
