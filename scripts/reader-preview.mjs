import {reader} from "./publication-reader.mjs";
const origin="https://patrickroziel.com";
export async function preview(request,env){
 const u=new URL(request.url);
 const m=u.pathname.match(/^\/(?:(fr|pl|es)\/)?(notes|scope|lights)\/([a-z0-9-]{1,160})$/);
 if(!m||request.headers.has("rsc"))return null;
 const lang=m[1]||"en";
 const url=origin+"/api/publications/"+lang+"/resolve/"+m[2]+"/"+m[3];
 const r=await env.PUBLIC.fetch(url,{redirect:"manual"});
 if(r.status===404)return null;
 if(!r.ok||!r.headers.get("content-type")?.startsWith("application/json"))return new Response(null,{status:503});
 const row=await r.json();
 if(!row.ownerReleased||row.path!==u.pathname)return null;
 const out=reader(row,lang,new URL(origin+u.pathname),request.method==="HEAD");
 out.headers.set("x-robots-tag","noindex, nofollow");
 out.headers.set("x-reader","original-76b3c453");
 return out;
}
export async function actions(req,env){
 const u=new URL(req.url);
 if(!u.pathname.startsWith("/api/notes/"))return null;
 const deny=status=>new Response(null,{status,headers:{"cache-control":"no-store"}});
 if(u.origin!=="https://patrickroziel-reading-lab.patrickroziel.workers.dev"||!["POST","GET"].includes(req.method))return deny(403);
 const origin=req.headers.get("origin");
 if(origin&&origin!==u.origin)return deny(403);
 const headers={"x-reader-visitor":req.headers.get("cookie")?.match(/(?:^|;\s*)__Host-reader=([\w-]{43})(?:;|$)/)?.[1]||""};
 let body;
 if(req.method==="POST"){
   if(origin!==u.origin||req.headers.get("content-type")?.split(";")[0]!=="application/json"||req.headers.get("sec-fetch-site")!=="same-origin")return deny(403);
   if(!req.body)return deny(400);
   const chunks=[];let size=0;
   for await(const chunk of req.body){size+=chunk.length;if(size>6400)return deny(413);chunks.push(chunk)}
   body=new Blob(chunks);
   headers["content-type"]="application/json";
 }
 return env.OWNER.fetch("https://publication.internal/reader-test/"+u.pathname.slice("/api/notes/".length)+u.search,{method:req.method,headers,body,redirect:"manual"});
}
