import {matchesSource} from "./source-paths.mjs";
import {chapter,chapterId} from "./chapter-two.mjs";
import {routes} from "./seo-approved.mjs";
import {extra} from "./reserved-pages.mjs";
export const reserved=new Set([...routes,...extra]);
const languages=["fr","en","pl","es"];
export function safe(row,lang){
 if(row.historical&&row.ownerReleased)return matchesSource(row)&&row.lang===lang&&row.path===row.alternates[lang];
 if(row.id===chapterId||row.historical)return chapter(row)&&row.lang===lang&&row.path===row.alternates[lang];
 return row.lang===lang&&row.path===row.alternates?.[lang]&&languages.every(l=>{
   const path=row.alternates[l];
   return typeof path==="string"&&path.startsWith((l==="en"?"":"/"+l)+"/"+row.section+"/")&&!reserved.has(path)&&/^\/(?:(?:fr|es|pl)\/)?(?:notes|scope|lights)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path);
 });
}
export async function batch(data,lang,section,page){
 const rows=section==="lights"?data.lights:data.entries.filter(e=>e.section===section);
 const offset=page*24;
 const items=rows.slice(offset,offset+24).map(({alternates,visuals,...card})=>section==="lights"?{...card,visuals}:card);
 // Detect inserts/revocations between requests without leaking the private R2 ETag.
 const bytes=new TextEncoder().encode(JSON.stringify(rows.map(r=>[r.id,r.revision])));
 const generation=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
 return {generation,lang,section,items,total:rows.length,next:offset+items.length<rows.length?page+1:null};
}
export function searchIndex(entries){
 return entries.map(({id,title,subtitle,summary,section,path,revision})=>({id:"v2:"+id,title,universe:section==="scope"?"air":section,href:path,revision,
    fields:[{text:title,weight:100},{text:subtitle||"",weight:70},{text:summary||"",weight:30}]}));
}
export function extendSitemap(xml,entries,ready){
 if(!xml.endsWith("</urlset>"))throw Error("Invalid sitemap");
 const extra=new Set();
 for(const row of entries){
   if(!safe(row,"fr")||!ready.has(row.id+"@"+row.revision))continue;
   for(const path of Object.values(row.alternates))if(!reserved.has(path))extra.add(path);
 }
 return xml.replace("</urlset>",Array.from(extra,path=>"<url><loc>https://patrickroziel.com"+path+"</loc></url>").join("")+"</urlset>");
}
