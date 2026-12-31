import satori from "satori";
import {art} from "./src/lib/editions/sections";
const backdrop=k=>"data:image/jpeg;base64,"+files[k];
const loadFonts=()=>["Anton","Manrope"].map((name,i)=>({name,weight:i?600:400,data:Uint8Array.from(atob(files[name]),c=>c.charCodeAt(0)).buffer}));
const coverBytes=async url=>url;
async function decode(src){
 const img=new Image();
 img.src=src;
 await img.decode();
 return img;
}
async function coverFrame(url,w,h){
 if(!url)return null;
 const img=await decode(url);
 const canvas=document.createElement("canvas");
 canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext("2d");
 const scale=Math.max(w/img.width,h/img.height);
 ctx.drawImage(img,(w-img.width*scale)/2,(h-img.height*scale)/2,img.width*scale,img.height*scale);
 function entropy(x){
   const data=ctx.getImageData(x,75,456,327).data,bins=new Uint32Array(256);
   for(let i=0;i<data.length;i+=4)bins[Math.round(.299*data[i]+.587*data[i+1]+.114*data[i+2])]++;
   return bins.reduce((s,n)=>{const p=n*4/data.length;return n?s-p*Math.log2(p):s},0);
 }
 return {image:canvas.toDataURL("image/jpeg",.91),direction:entropy(744)+.55<entropy(0)?"right":"left",y:122};
}
async function prepare(){
 const form=document.querySelector("#cards");
 const data=JSON.parse(document.querySelector("#editions").textContent);
 const submit=form.querySelector("button");
 const body=new FormData(form);
 for(const lang of ["fr","en","pl","es"]){
   const svg=await renderEditionCard({...data[lang],photo:data.cover?location.pathname+"?id="+encodeURIComponent(data.id)+"&cover=1":null},lang);
   const img=await decode("data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg));
   const canvas=document.createElement("canvas");
   canvas.width=1200;canvas.height=630;
   canvas.getContext("2d").drawImage(img,0,0);
   const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.86));
   if(!jpeg||jpeg.size>390000)throw Error();
   body.set("card_"+lang,jpeg,lang+".jpg");
   const thumb=await decode(URL.createObjectURL(jpeg));
   thumb.width=300;thumb.alt=lang;form.before(thumb);
 }
 form.addEventListener("submit",async e=>{
   e.preventDefault();submit.disabled=true;
   if(body.get("action")==="release"){
     if(typeof window.sendStudioRelease!=="function")throw Error("release-client");
     return window.sendStudioRelease(body);
   }
   try{
     const r=await fetch(location.href,{method:"POST",body,credentials:"same-origin"});
     if(!r.ok||!r.redirected||new URL(r.url).pathname!=="/studio")throw Error();
     location.replace(r.url);
   }catch{document.querySelector("#status").textContent="Réponse non confirmée. Relire la révision avant de réessayer."}
 });
 document.querySelector("#status").textContent="Vérifiez les quatre cartes.";
 submit.disabled=false;
}
prepare().catch(()=>document.querySelector("#status").textContent="Génération incomplète. Publication bloquée.");
