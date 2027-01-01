import {opaque,sha256} from "./crypto.mjs";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const headers={"cache-control":"private,no-store","x-robots-tag":"noindex","x-content-type-options":"nosniff"};
const error=status=>new Response(null,{status,headers});
// Only internal service requests. This namespace never shares public reaction records.
export async function readerActions(req,store){
 const u=new URL(req.url);
 if(u.origin!=="https://publication.internal"||!["GET","POST"].includes(req.method))return error(404);
 const bulk=u.pathname==="/reader-test/likes"&&req.method==="GET";
 const single=u.pathname.match(/^\/reader-test\/([a-f0-9-]{36})\/(likes|comments)$/);
 const ids=bulk?(u.searchParams.get("ids")||"").split(","):single&&!u.search?[single[1]]:[];
 if(ids.length!==1||!uuid.test(ids[0])||(!bulk&&req.method==="GET"&&single[2]!=="comments"))return error(404);
 const id=ids[0],key="studio-reactions-reader-"+id;
 const current=await store.read("studio-active");
 if(current?.value.docs[id]?.published?.domain!==true)return error(404);
 const old=await store.read(key),state=old?.value??{likes:[],comments:[]};
 const cookie=req.headers.get("x-reader-visitor")||"";
 const visitor=/^[\w-]{43}$/.test(cookie)?cookie:opaque();
 const author=sha256(id+":"+visitor);
 const likes=()=>({available:true,count:state.likes.length,liked:state.likes.includes(author)});
 if(bulk)return Response.json({posts:{[id]:likes()}},{headers:{...headers,...(visitor===cookie?{}:{"set-cookie":"__Host-reader="+visitor+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000"})}});
 if(req.method==="GET")return Response.json({comments:state.comments.filter(c=>c.state==="approved").map(c=>({id:c.id,name:c.name,body:c.text,createdAt:new Date(c.time).toISOString()}))},{headers});
 if(visitor!==cookie||req.headers.get("content-type")!=="application/json")return error(403);
 const data=await req.json().catch(()=>null);
 if(!data||typeof data!=="object")return error(400);
 if(single[2]==="likes"){
   if(typeof data.liked!=="boolean")return error(400);
   const set=new Set(state.likes);if(data.liked)set.add(author);else set.delete(author);
   if(set.size>500)return error(429);
   state.likes=[...set];
 }else{
   if(data.website||typeof data.name!=="string"||!data.name.trim()||data.name.length>40||typeof data.body!=="string"||!data.body.trim()||data.body.length>800)return error(400);
   if(state.comments.length>=100||state.comments.filter(c=>c.author===author&&c.time>Date.now()-3600000).length>=5)return error(429);
   state.comments.push({id:crypto.randomUUID(),author,name:data.name.trim(),text:data.body.trim(),time:Date.now(),state:"pending"});
 }
 if((await store.read("studio-active"))?.etag!==current.etag)return error(409);
 await store.write(key,state,old?.etag??null);
 return Response.json(single[2]==="likes"?likes():{pending:true},{headers});
}
