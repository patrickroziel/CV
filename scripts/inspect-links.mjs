import {readFileSync} from "node:fs";
const base="https://patrickroziel-continuity.patrickroziel.workers.dev";
const {routes}=await(await fetch(base+"/release.json")).json();
const known=JSON.parse(readFileSync(".shadow/public.json","utf8")).ghostPages?.filter(g=>g.visible===true).map(g=>g.slug)||[];
const extra=new Set(),queue=routes.slice();
async function scan(){
 while(queue.length){
   const path=queue.pop(),res=await fetch(base+path,{redirect:"error"});
   const html=await res.text();
   for(const [,value] of html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)){
     const u=new URL(value,base+path);
     if(u.origin===base&&!routes.includes(u.pathname))extra.add(u.pathname);
   }
 }
}
await Promise.all(Array.from({length:5},scan));
const rows=[...extra];console.log("SECONDARY_COUNT",rows.length);
console.log("APPROVED_GHOST_COUNT",known.length);
async function check(){
 while(rows.length){
   const path=rows.pop();
   const u=new URL(base);u.pathname=path;
   const res=await fetch(u,{redirect:"manual"});
   if(res.status!==200){
     const slug=path.split("/").pop();
     const alt=routes.includes(path.replace(/^\/fr\//,"/"));
     console.log("MISSING",path.split("/").slice(0,-1).join("/").slice(0,45),slug.length,known.includes(slug),alt,/^[0-9a-f-]{36}$/.test(slug));
   }
   await res.body?.cancel();
 }
}
await Promise.all(Array.from({length:3},check));