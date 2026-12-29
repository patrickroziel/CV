import assert from "node:assert/strict";
const base="https://patrickroziel-continuity.patrickroziel.workers.dev";
const rescue="https://patrickroziel-migration.patrickroziel.workers.dev";
async function hit(url){
 const r=await fetch(url,{redirect:"manual",signal:AbortSignal.timeout(20000)});
 assert.equal(r.status,200,new URL(url).pathname);return r;
}
assert.equal((await fetch(base+"/fr/notes",{method:"POST",redirect:"manual"})).status,405);
assert.equal((await fetch(base+"/api/editorial/mcp",{redirect:"manual"})).status,404);
assert.equal((await hit(base+"/archive")).headers.get("x-site-mode"),"read-only");
const backup=await(await hit(rescue+"/archive")).text();
console.log("RESCUE_ARCHIVE",backup.match(/<a\b/g)?.length);
assert.ok(backup.includes("/fr/notes"));
const {commit,routes}=await(await hit(base+"/release.json")).json();
assert.ok(routes.length>=297);
const queue=[...routes],links=new Set(),assets=new Set(),failed=[];
async function inspect(){
 while(queue.length){
   const path=queue.pop();
   try{
    const url=new URL(path,base);
    assert.equal(url.origin,base);
    const html=await(await hit(url)).text();
    assert.ok(html.includes("</html>"));
    for(const [,value] of html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)){
      const u=new URL(value,url);
      if(u.origin===base&&!routes.includes(u.pathname))links.add(u.pathname);
    }
    for(const [,src] of html.matchAll(/(?:src|poster)="(https:\/\/(?:www\.)?patrickroziel\.com\/[^"]+)"/g))assets.add(new URL(src).pathname);
   }catch{failed.push(path)}
 }
}
await Promise.all(Array.from({length:5},inspect));
console.log("CONTINUITY",commit,routes.length-failed.length,failed.length,links.size,assets.size);
console.log("EXTRA_LINK_GROUPS",JSON.stringify([...new Set([...links].map(x=>x.split("/").slice(0,2).join("/")))].slice(0,25)));
console.log("FAILED_PATHS",failed.slice(0,4).join(" "));
const extra=[...links],bad=[];
async function more(){
 while(extra.length){
   const path=extra.pop(),url=new URL(base);url.pathname=path;
   const res=await fetch(url,{redirect:"manual",signal:AbortSignal.timeout(20000)});
   if(res.status!==200)bad.push([path.split("/")[1],res.status]);
   await res.body?.cancel();
 }
}
await Promise.all(Array.from({length:3},more));
console.log("SECONDARY",links.size,bad.length,JSON.stringify([...new Set(bad.map(x=>x.join(":")))]));
assert.equal(failed.length,0);
assert.equal(bad.length,0);
