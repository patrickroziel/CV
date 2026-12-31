import {Buffer} from "node:buffer";
import {EditorialError} from "./config.mjs";
const sri="sha256-xttQqXFkYZI+GpyiWdd09a9TdXoUCMpSP7ZV/d+jtR4=";
export async function script(bucket){
 const file=await bucket.get("patrick-roziel/share/20261231/studio-c6db50a97164.gz.b64");
 if(!file)return new Response(null,{status:503});
 return new Response(Buffer.from(await file.text(),"base64"),{encodeBody:"manual",headers:{
   "Content-Encoding":"gzip","Content-Type":"application/javascript","Cache-Control":"private, no-store",
   "X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"
 }});
}
export async function studioCards(d,id,csrf,store,html,esc,chapter=false,subtitles={},domain=false){
 const data={id,cover:!!d.cover};
 for(const lang of ["fr","en","pl","es"]){
   const e=(await store.read(d.versions[lang].ref)).value;
   const section=d.section==="scope"?"air":d.section;
   data[lang]={title:e.title,subtitle:e.subtitle??subtitles[lang]??"",kind:chapter?"book":section==="notes"&&d.versions.fr.title&&data.fr?.kind==="book"?"book":section,
     label:d.section==="scope"?"Scope":d.section==="lights"?"Lights":"Notes",path:"/"+section+"/"+id};
   if(lang==="fr"&&section==="notes"&&e.category==="Livre")data.fr.kind="book";
 }
 return html('<p id="status">Préparation des quatre cartes…</p><textarea hidden id="editions">'+esc(JSON.stringify(data))+'</textarea>'+
   '<form id="cards" method="post"><input type="hidden" name="csrf" value="'+csrf+'"><input type="hidden" name="action" value="'+(chapter?"stageChapter":domain?"release":"publish")+'"><input type="hidden" name="revision" value="'+d.revision+'"><button disabled>'+(chapter?"Préparer la révision privée du chapitre":domain?"Publier les quatre éditions sur patrickroziel.com":"Publier les quatre éditions en test")+'</button></form>'+
   (domain?'<script src="/release-client.js"></script>':"")+'<script src="/studio-cards.js" integrity="'+sri+'"></script>',{"content-security-policy":"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});
}
const invalid=()=>{throw new EditorialError("invalid_card","Carte invalide",400)};
export async function validateCard(file){
 if(!(file?.size>=64)||file.size>390000||file.type!=="image/jpeg")invalid();
 const b=Buffer.from(await file.arrayBuffer());
 if(b.readUInt16BE(0)!==0xffd8||b.readUInt16BE(b.length-2)!==0xffd9)invalid();
 let frame=false;const parts=[b.subarray(0,2)];
 for(let pos=2;pos+4<b.length;){
   const tag=b.readUInt16BE(pos),length=b.readUInt16BE(pos+2);
   if(length<2||pos+2+length>b.length)invalid();
   if(tag===0xffda&&frame)return {mime:file.type,data:Buffer.concat([...parts,b.subarray(pos)]).toString("base64")};
   if(tag===0xffe1||tag===0xfffe){pos+=2+length;continue}
   if(tag===0xffe2&&b.subarray(pos+4,pos+16).toString("ascii")==="ICC_PROFILE\0"){parts.push(b.subarray(pos,pos+2+length));pos+=2+length;continue}
   parts.push(b.subarray(pos,pos+2+length));
   if(tag===0xffc0||tag===0xffc2){
     if(frame||length<8||b.readUInt16BE(pos+5)!==630||b.readUInt16BE(pos+7)!==1200)invalid();
     frame=true;
   }else if(![0xffe0,0xffdb,0xffc4,0xffdd].includes(tag))invalid();
   pos+=2+length;
 }
 invalid();
}
