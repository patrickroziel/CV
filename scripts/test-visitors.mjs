import assert from "node:assert/strict";
const id=crypto.randomUUID();
const origin="https://patrickroziel-editorial-lab.patrickroziel.workers.dev/v1/"+id+"/";
const editor=process.env.LAB_EDITOR,reader=process.env.LAB_READER;
assert.ok(editor&&reader&&editor!==reader);
let revision=0,visitor=0;
const cookies=[];
async function call(path,body,status=200,token=["edit","moderation"].includes(path)?editor:reader){
 const res=await fetch(origin+path,{method:body?"POST":"GET",headers:{...(path==="interactions"&&cookies[visitor]?{cookie:cookies[visitor]}:{}),authorization:"Bearer "+token,"Content-Type":"application/json"},body:body?JSON.stringify({revision,...body}):undefined,redirect:"error",signal:AbortSignal.timeout(45000)});
 console.log("LAB",path,body?.action||"read",res.status,revision);
 assert.equal(res.status,status);
 if(status!==200)return;
 const tokenCookie=res.headers.get("set-cookie");
 if(tokenCookie){
   assert.match(tokenCookie,/HttpOnly; Secure; SameSite=Strict/);
   cookies[visitor]=tokenCookie.split(";")[0];
 }
 if(path==="asset")return Buffer.from(await res.arrayBuffer()).toString("base64");
 const json=await res.json();
 if(body)assert.equal(json.revision,++revision);
 else assert.equal(json.revision,revision);
 return body?json.changed:json.data;
}
await call("edit",{action:"create",lang:"fr",title:"Test privé",text:"A et B"});
await call("edit",{action:"publish"});
const read=()=>call("interactions");
const like=liked=>call("interactions",{action:"like",liked});
await read();await like(true);await like(true);
assert.deepEqual(await read(),{liked:true,likes:1,comments:[]});
visitor=1;
assert.deepEqual(await read(),{liked:false,likes:1,comments:[]});
assert.notEqual(cookies[0],cookies[1]);
await like(true);
await call("interactions",{action:"comment",text:"Message B"});
visitor=0;
assert.deepEqual(await read(),{liked:true,likes:2,comments:[]});
await call("moderation",null,404,reader);
const [comment]=await call("moderation");
assert.ok(!comment.visitor);
await call("moderation",{id:comment.id,state:"approved"});
assert.deepEqual((await read()).comments,["Message B"]);
await like(false);
visitor=1;
assert.deepEqual(await read(),{liked:true,likes:1,comments:["Message B"]});
await call("moderation",{id:comment.id,state:"rejected"});
assert.deepEqual((await read()).comments,[]);
await call("edit",{action:"withdraw"});
await call("interactions",null,404);
console.log("MULTI_OK",id,revision);
