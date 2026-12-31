import {JPEGEncoder,notice} from "./jpeg-fallback.mjs";
// Only the renderer owns the final FormData containing the generated JPEGs.
export function client(){
 const status=document.querySelector("#status");
 const tell=t=>status.textContent=t;
 let started=false;
 window.sendStudioRelease=async data=>{
   if(started)return;
   started=true;
   let step="préparation";
   try{
     for(const lang of ["fr","en","pl","es"]){
       const file=data.get("card_"+lang);
       if(!(file instanceof Blob)||!file.size||file.type!=="image/jpeg")throw Error("JPEG absent · "+lang);
     }
     const recovered=[];
     const normalize=async file=>{
       const img=new Image(),url=URL.createObjectURL(file);
       try{
         img.src=url;await img.decode();
         if(img.naturalWidth!==1200||img.naturalHeight!==630)throw Error("dimensions JPEG");
         const canvas=document.createElement("canvas");
         canvas.width=1200;canvas.height=630;
         const ctx=canvas.getContext("2d",{colorSpace:"srgb"});
         ctx.drawImage(img,0,0);
         const pixels=ctx.getImageData(0,0,1200,630);
         for(const quality of [92,86,78]){
           const bytes=new JPEGEncoder(quality).encode(pixels);
           if(bytes.length>390000)continue;
           let text="";
           for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
           return btoa(text);
         }
         throw Error("JPEG trop volumineux");
       }finally{URL.revokeObjectURL(url)}
     };
     const send=async (body,canNormalize=false)=>{
       const r=await fetch(location.href,{method:"POST",body,credentials:"same-origin",redirect:"error",headers:{accept:"application/json","x-release":"2"}});
       const result=await r.json().catch(()=>({}));
       if(canNormalize&&r.status===400&&/^jpeg_[a-z0-9_]+$/.test(result.error))return {retry:result.error};
       if(!r.ok||!result.ok)throw Error("HTTP "+r.status+" · "+String(result.error||"réponse inattendue").slice(0,60)+" · "+(r.headers.get("cf-ray")||""));
       return result;
     };
     const make=action=>new URLSearchParams({csrf:data.get("csrf"),revision:data.get("revision"),action});
     const final=make("release");
     for(const lang of ["fr","en","pl","es"]){
       step="carte "+lang;tell("Enregistrement de la "+step+"…");
       const file=data.get("card_"+lang);
       const part=new FormData();
       for(const [k,v] of make("stageCard"))part.set(k,v);
       part.set("locale",lang);part.set("image",file,lang+".jpg");
       let {ref,retry}=await send(part,true);
       if(retry){
         recovered.push(lang+" "+retry);
         step+=" ("+retry+")";tell("Conversion "+step);
         const clean=make("stageCard");
         clean.set("locale",lang);clean.set("jpeg",await normalize(file));
         ref=(await send(clean)).ref;
       }
       if(!/^studio-card-[a-zA-Z0-9_-]{43}$/.test(ref))throw Error("référence manquante");
       final.set("ref_"+lang,ref);
     }
     step="publication";tell("Publication et relecture…");
     const ack=await send(final);
     if(ack.revision!==Number(data.get("revision"))+1)throw Error("révision inattendue");
     tell("Publication enregistrée · révision "+ack.revision+(recovered.length?" · Conversion "+recovered.join(", "):""));
     for(const [lang,path] of Object.entries(ack.paths)){
       const a=document.createElement("a");a.href="https://patrickroziel.com"+path;a.textContent=" "+lang.toUpperCase()+" ";status.append(a);
     }
   }catch(err){tell("Étape "+step+" · "+err.message+" · Vérifiez la révision dans Editorial V2 avant tout nouvel envoi.")}
 };
}
export const code=notice+JPEGEncoder.toString()+";("+client.toString()+")();";
