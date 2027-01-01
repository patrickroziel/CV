import {EditorialError} from "./config.mjs";
const fail=code=>{throw new EditorialError(code,code,409)};
export function anchors(body){
 const blocks=Array.from(body.matchAll(/<(p|h2)\b[^>]*>[\s\S]*?<\/\1\s*>/gi));
 let paragraph=0,section=0;
 return blocks.map((m,i)=>{
   const isHeading=m[1].toLowerCase()==="h2";
   const stop=isHeading?blocks.slice(i+1).find(x=>x[1].toLowerCase()==="h2")?.index??body.length:m.index+m[0].length;
   return {type:isHeading?"section":"paragraph",index:isHeading?++section:++paragraph,start:m.index,end:stop,excerpt:m[0].replace(/<[^>]+>/g,"").slice(0,90)};
 });
}
export function place(editions,args){
 const {operation,item,mediaId,position,overrides,captions}=args;
 if(!/^[a-zA-Z0-9_-]{1,120}$/.test(mediaId)||mediaId==="v2_cover_video")fail("invalid_media_id");
 const marker="[[MEDIA:"+mediaId+"]]";
 const result={},counts=new Set();
 for(const [lang,original] of Object.entries(editions)){
   const e=structuredClone(original);
   const list=e.inlineMedia??=[];
   const i=list.findIndex(m=>m.id===mediaId);
   if(operation==="add"?i>=0:i<0)fail("media_conflict_"+lang);
   if(operation!=="add"&&e.body.split(marker).length!==2)fail("ambiguous_marker_"+lang);
   if(operation==="remove"||operation==="move")e.body=e.body.replace(marker,"");
   if(operation==="remove")list.splice(i,1);
   if(operation==="add"||operation==="replace"){
     if(!item||item.id!==mediaId||!item.url)fail("missing_media");
     const entity={...item};
     if(captions||item.caption){
       if(!captions?.[lang]?.trim())fail("missing_caption_"+lang);
       entity.caption=captions[lang];
     }
     if(i<0)list.push(entity);else list[i]=entity;
   }
   if(operation==="add"||operation==="move"){
     const where=overrides?.[lang]??position;
     if(!where)fail("position_required");
     const positions=anchors(e.body).filter(b=>b.type===where.type);
     if(!overrides?.[lang])counts.add(positions.length);
     const block=positions.find(b=>b.index===where.index);
     if(!block)fail("anchor_missing_"+lang);
     const at=where.side==="before"?block.start:block.end;
     e.body=e.body.slice(0,at)+marker+e.body.slice(at);
   }
   result[lang]=e;
 }
 if(counts.size>1)fail("explicit_localized_positions_required");
 return result;
}
