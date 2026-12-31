// Run with node --import tsx scripts/cards/render-frozen.ts INPUT.json OUT.
// INPUT is an array of public Card objects with lang, url, original and guard.
// Render only the selected URLs. Never insert an unapproved draft in this list.
import {renderEditionCard} from "../../src/lib/og/edition-card";
import type {Card} from "../../src/lib/server/share-edition";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import sharp from "sharp";
type Row=Card & {url:string;lang:"fr"|"en"|"pl"|"es";original:string;guard?:string};
async function run(){
 const [input,dir]=process.argv.slice(2);
 const rows:Row[]=JSON.parse(readFileSync(input,"utf8"));
 mkdirSync(dir,{recursive:true});
 const manifest:Record<string,string[]>={};
 for(const row of rows){
   if(!row.url.startsWith("/cards/"+row.lang+"/")||!row.url.endsWith(".jpg")||manifest[row.url]||row.pending)throw Error("Invalid route");
   if(row.photo){
     const u=new URL(row.photo);
     if(u.origin==="https://patrickroziel.com"&&(!u.pathname.startsWith("/api/editorial/assets/")||row.guard!==u.pathname))throw Error("Protected reference required");
     if(u.origin==="https://media.patrickroziel.com"&&row.guard!==row.photo)throw Error("Origin reference required");
   }
   const img=await renderEditionCard(row,row.lang as Parameters<typeof renderEditionCard>[1]);
   if(img.headers.has("X-Share-Fallback"))throw Error("Cover unavailable for "+row.original);
   const jpeg=await sharp(Buffer.from(await img.arrayBuffer())).jpeg({quality:86,mozjpeg:true}).toBuffer();
   const key=createHash("sha256").update(jpeg).digest("hex");
   writeFileSync(join(dir,key+".b64"),jpeg.toString("base64"));
   manifest[row.url]=[key,row.guard||""];
 }
 writeFileSync(join(dir,"delta.json"),JSON.stringify(manifest),{flag:"wx"});
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
