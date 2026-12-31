// Capture the renderer's FormData before it adds the four JPEGs.
export function client(){
 const form=document.querySelector("#cards"),status=document.querySelector("#status");
 let data;
 form.addEventListener("formdata",event=>{data=event.formData},{once:true});
 const tell=t=>status.textContent=t;
 form.addEventListener("submit",async e=>{
   e.preventDefault();e.stopImmediatePropagation();
   form.querySelector("button").disabled=true;
   let step="préparation";
   try{
     if(!data)throw Error("formulaire indisponible");
     const send=async body=>{
       const r=await fetch(location.href,{method:"POST",body,credentials:"same-origin",redirect:"error",headers:{accept:"application/json","x-release":"2"}});
       const result=await r.json().catch(()=>({}));
       if(!r.ok||!result.ok)throw Error("HTTP "+r.status+" · "+String(result.error||"réponse inattendue").slice(0,60)+" · "+(r.headers.get("cf-ray")||""));
       return result;
     };
     const make=action=>new URLSearchParams({csrf:data.get("csrf"),revision:data.get("revision"),action});
     const final=make("release");
     for(const lang of ["fr","en","pl","es"]){
       step="carte "+lang;tell("Enregistrement de la "+step+"…");
       const file=data.get("card_"+lang);
       if(!file?.size)throw Error("image absente");
       const part=new FormData();
       for(const [k,v] of make("stageCard"))part.set(k,v);
       part.set("locale",lang);part.set("image",file,lang+".jpg");
       const {ref}=await send(part);
       final.set("ref_"+lang,ref);
     }
     step="publication";tell("Publication et relecture…");
     const ack=await send(final);
     if(ack.revision!==Number(data.get("revision"))+1)throw Error("révision inattendue");
     tell("Publication enregistrée · révision "+ack.revision);
     for(const [lang,path] of Object.entries(ack.paths)){
       const a=document.createElement("a");a.href="https://patrickroziel.com"+path;a.textContent=" "+lang.toUpperCase()+" ";status.append(a);
     }
   }catch(err){tell("Étape "+step+" · "+err.message+" · Vérifiez la révision dans Editorial V2 avant tout nouvel envoi.")}
 },true);
}
export const code="("+client.toString()+")();";
