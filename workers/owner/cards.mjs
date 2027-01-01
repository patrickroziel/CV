import {Buffer} from "node:buffer";
import {EditorialError} from "./config.mjs";
const sri="sha256-mV+XO8CSfKLIF2vEtLpVomjDY8VdG8r6gXoihWiQ/FA=";
export async function script(bucket){
 const file=await bucket.get("patrick-roziel/share/20261231/studio-995f973bc092.gz.b64");
 if(!file)return new Response(null,{status:503});
 return new Response(Buffer.from(await file.text(),"base64"),{encodeBody:"manual",headers:{
   "Content-Encoding":"gzip","Content-Type":"application/javascript","Cache-Control":"private, no-store",
   "X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"
 }});
}
export async function studioCards(d,id,csrf,store,html,esc,chapter=false,subtitles={},domain=false){
 return renderStudio(await cardInput(d,id,store,chapter,subtitles),d,csrf,html,esc,chapter,domain);
}
export async function cardInput(d,id,store,chapter=false,subtitles={}){
 const data={id,cover:!!d.cover};
 for(const lang of ["fr","en","pl","es"]){
   const e=(await store.read(d.versions[lang].ref)).value;
   const section=d.section==="scope"?"air":d.section;
   data[lang]={title:e.title,subtitle:e.subtitle??subtitles[lang]??"",kind:chapter?"book":section==="notes"&&d.versions.fr.title&&data.fr?.kind==="book"?"book":section,
     label:d.section==="scope"?"Scope":d.section==="lights"?"Lights":"Notes",path:"/"+section+"/"+id};
   if(lang==="fr"&&section==="notes"&&e.category==="Livre")data.fr.kind="book";
 }
 return data;
}
function renderStudio(data,d,csrf,html,esc,chapter,domain){
 return html('<p id="status">Préparation des quatre cartes…</p><textarea hidden id="editions">'+esc(JSON.stringify(data))+'</textarea>'+
   '<form id="cards" method="post"><input type="hidden" name="csrf" value="'+csrf+'"><input type="hidden" name="action" value="'+(chapter?"stageChapter":domain?"release":"publish")+'"><input type="hidden" name="revision" value="'+d.revision+'"><button disabled>'+(chapter?"Préparer la révision privée du chapitre":domain?"Publier les quatre éditions sur patrickroziel.com":"Publier les quatre éditions en test")+'</button></form>'+
   (domain?'<script src="/release-client.js"></script>':"")+'<script src="/studio-cards.js" integrity="'+sri+'"></script>',{"content-security-policy":"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});
}
function invalid(reason){throw new EditorialError("jpeg_"+reason,"Carte invalide",400)}
export async function validateCard(file){
 if(!file)invalid("missing");
 if(typeof file.arrayBuffer!=="function")invalid("not_file");
 if(!(file.size>=64))invalid("too_small");
 if(file.size>390000)invalid("too_large");
 if(file.type!=="image/jpeg")invalid("mime");
 const b=Buffer.from(await file.arrayBuffer());
 if(b.length!==file.size)invalid("size_mismatch");
 if(b.readUInt16BE(0)!==0xffd8)invalid("soi");
 const parts=[b.subarray(0,2)],icc=[];
 let frame=0,scans=0,segments=0,pos=2,profiles=0;
 while(pos<b.length){
   if(++segments>512)invalid("segments");
   if(b[pos++]!==255)invalid("marker_prefix");
   while(b[pos]===255)pos++;
   if(pos>=b.length)invalid("truncated_marker");
   const tag=b[pos++],start=pos-2;
   if(tag===217){
     if(!scans)invalid("no_scan");
     if(pos!==b.length)invalid("trailing_data");
     if(icc.length!==profiles)invalid("icc_incomplete");
     if(profiles){
       const profile=Buffer.concat(icc);
       if(profile.length<128||profile.readUInt32BE(0)!==profile.length)invalid("icc_size");
       if(profile.toString("latin1",36,40)!=="acsp")invalid("icc_signature");
     }
     parts.push(b.subarray(start,pos));
     return {mime:"image/jpeg",data:Buffer.concat(parts).toString("base64")};
   }
   if(pos+2>b.length)invalid("missing_length");
   const length=b.readUInt16BE(pos),end=pos+length;
   if(length<2)invalid("segment_length");
   if(end>b.length)invalid("segment_overrun");
   if(tag===192||tag===193||tag===194){
     if(frame)invalid("multiple_frames");
     if(length<11||length!==8+3*b[pos+7])invalid("frame_length");
     if(b[pos+2]!==8)invalid("precision");
     if(b.readUInt16BE(pos+3)!==630)invalid("height");
     if(b.readUInt16BE(pos+5)!==1200)invalid("width");
     frame=b[pos+7];
     if(![1,3].includes(frame))invalid("components");
   }else if(tag===218){
     if(!frame)invalid("scan_before_frame");
     if(length<8||length!==6+2*b[pos+2]||b[pos+2]>frame)invalid("scan_length");
     if(++scans>64)invalid("scans");
   }else if(tag===226&&length>=16&&b.toString("latin1",pos+2,pos+14)==="ICC_PROFILE\0"){
     if(b[pos+14]!==icc.length+1)invalid("icc_order");
     if(!b[pos+15]||(profiles&&profiles!==b[pos+15]))invalid("icc_count");
     profiles=b[pos+15];icc.push(b.subarray(pos+16,end));
   }else if(tag===224&&length===16&&b.toString("latin1",pos+2,pos+7)==="JFIF\0"){
     // Standard JFIF without thumbnail.
   }else if(tag===238&&length===14&&b.toString("latin1",pos+2,pos+7)==="Adobe"){
     // Adobe colour transform.
   }else if((tag>=224&&tag<=239)||tag===254){
     pos=end;continue; // Strip EXIF, MPF, XMP, comments and other application data.
   }else if(![219,196,221].includes(tag))invalid("marker_ff"+tag.toString(16).padStart(2,"0"));
   parts.push(b.subarray(start,end));pos=end;
   if(tag===218){
     let next=pos;
     while(true){
       next=b.indexOf(255,next);
       if(next<0||next+1>=b.length)invalid("missing_eoi");
       const marker=b[next+1];
       if(marker!==0&&(marker<208||marker>215))break;
       next+=2;
     }
     if(next===pos)invalid("empty_scan");
     parts.push(b.subarray(pos,next));pos=next;
   }
 }
 invalid("no_eoi");
}
