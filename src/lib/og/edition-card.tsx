import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ImageResponse } from "next/og";
import { art } from "@/lib/editions/sections";
import type { Card } from "@/lib/server/share-edition";
import type { NativeLocale } from "@/lib/editions/urls";

const assets = new Map<string,Promise<string>>();
function backdrop(name:string) {
  let asset=assets.get(name);
  if(!asset){asset=readFile(path.join(process.cwd(),"public/share",name+".jpg")).then(b=>"data:image/jpeg;base64,"+b.toString("base64"));assets.set(name,asset);}
  return asset;
}
const fontDir=path.join(process.cwd(),"src/lib/og/fonts");
let fonts:Promise<{name:string;data:Buffer;weight:500|600}[]> | undefined;
function loadFonts(){
  return fonts ??= Promise.all([
    readFile(path.join(fontDir,"Manrope.ttf")).then(data=>({name:"Manrope",data,weight:600 as const})),
    readFile(path.join(fontDir,"Cormorant.ttf")).then(data=>({name:"Cormorant",data,weight:500 as const})),
  ]);
}
async function photograph(url?:string|null) {
  if(!url)return null;
  try {
    const remote=new URL(url);
    const allowed=["patrickroziel.com","media.patrickroziel.com","res.cloudinary.com","i.ytimg.com","img.youtube.com","images.unsplash.com","encrypted-tbn0.gstatic.com","i.scdn.co"];
    if(remote.protocol!=="https:" || !allowed.includes(remote.hostname) || remote.username || remote.password || remote.port)return null;
    const res=await fetch(url,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(5500)});
    if(!res.ok || !res.body || Number(res.headers.get("content-length"))>16_000_000)return null;
    const reader=res.body.getReader(), chunks:Uint8Array[]=[];let total=0;
    for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>16_000_000){await reader.cancel();return null;}chunks.push(value);}
    const bytes=await sharp(Buffer.concat(chunks),{limitInputPixels:50_000_000}).rotate().resize(820,740,{fit:"cover",position:"attention"}).jpeg({quality:82}).toBuffer();
    return "data:image/jpeg;base64,"+bytes.toString("base64");
  } catch {return null;}
}

export async function renderEditionCard(card:Card,locale:NativeLocale,story=false) {
  const [texture,ink,accent]=art[card.kind];
  const [bg,photo,typefaces]=await Promise.all([backdrop(texture),photograph(card.photo),loadFonts()]);
  const work=card.path==="/work", home=card.kind==="home", book=card.kind==="book";
  const section=["/notes","/air","/lights","/projets","/plan-du-site"].includes(card.path);
  const cuts=work?await Promise.all([1,2,3].map(n=>backdrop("cut-"+n))):[];
  const w=story?1080:1200,h=story?1920:630;
  const long=card.title.length;
  const size=work||home?108:section?138:long>115?46:long>78?53:long>48?62:long>28?74:88;
  const split=!!photo&&!story;
  const heading=(!work&&!home&&!section&&long>158)?card.title.slice(0,154).replace(/\s+\S*$/,"")+"…":card.title;
  const tag=work?"Work   /   Portfolio":home?"Notes   /   Scope   /   Work   /   Lights":section?"Patrick Roziel":card.label;
  const copy=card.subtitle && (work||home||section||book||long<65) ? card.subtitle : "";
  const small=copy.length>100?23:copy.length>60?26:31;
  const pad=story?84:72;
  return new ImageResponse(
    <div style={{display:"flex",position:"relative",width:w,height:h,color:"#fffaf0",backgroundColor:ink,fontFamily:"Manrope",overflow:"hidden"}}>
      <img src={bg} alt="" width={w} height={h} style={{position:"absolute",inset:0,objectFit:"cover"}}/>
      {photo&&<img src={photo} alt="" width={split?525:w} height={story?850:h} style={{position:"absolute",top:0,right:0,objectFit:"cover"}}/>}
      <div style={{display:"flex",position:"absolute",top:0,left:0,width:w,height:h,backgroundImage:split?`linear-gradient(90deg, ${ink} 0%, ${ink} 47%, rgba(3,10,14,.86) 55%, rgba(3,10,14,.08) 72%)`:story?"linear-gradient(0deg,rgba(4,12,16,.91) 1%,rgba(4,12,16,.77) 56%,rgba(4,12,16,.1) 97%)":work?"linear-gradient(90deg,rgba(1,8,6,.22),rgba(1,8,6,0))":"linear-gradient(90deg,rgba(2,12,18,.84) 0%,rgba(2,12,18,.4) 53%,rgba(2,12,18,.05) 100%)"}}/>
      {book && <div style={{display:"flex",position:"absolute",left:36,top:0,bottom:0,width:3,backgroundColor:accent}}/>}
      <div style={{position:"absolute",left:pad,top:story?128:59,display:"flex",alignItems:"center",fontSize:18,letterSpacing:3.3,color:accent}}>
        <div style={{display:"flex",width:36,height:2,backgroundColor:accent,marginRight:18}}/>{tag.toLocaleUpperCase(locale)}
      </div>
      <div style={{position:"absolute",left:pad,top:story?575:111,width:story?w-2*pad:split?634:work?770:925,height:story?800:work?350:390,display:"flex",flexDirection:"column",justifyContent:"center"}}>
        <div style={{display:"flex",fontFamily:"Cormorant",fontWeight:500,fontSize:size,lineHeight:0.99,letterSpacing:size>90?-3:-1.6}}>{heading}</div>
        {copy&&<div style={{display:"flex",marginTop:work||section?20:19,fontSize:small,lineHeight:1.26,maxWidth:split?585:800,color:"#f3efe3"}}>{copy.length>140?copy.slice(0,136).replace(/\s+\S*$/,"")+"…":copy}</div>}
      </div>
      {work&&<div style={{display:"flex",position:"absolute",left:pad,top:story?1360:455,gap:6}}>{cuts.map((src,i)=><img key={i} src={src} width={110} height={54} alt="" style={{objectFit:"cover",border:"1px solid rgba(246,227,185,.36)"}}/>)}</div>}
      <div style={{display:"flex",position:"absolute",bottom:story?125:55,left:pad,right:pad,alignItems:"center",justifyContent:"space-between",borderTop:"1px solid rgba(244,239,222,.38)",paddingTop:13,fontSize:17,letterSpacing:0.5}}>
        <span>{home||work||section?"patrickroziel.com":"Patrick Roziel"}</span><span style={{color:"#f0e9dd"}}>{locale.toUpperCase()}</span>
      </div>
    </div>,{width:w,height:h,fonts:typefaces});
}
export async function cardResponse(card:Card,locale:NativeLocale,story=false,versioned=false) {
  const image=await renderEditionCard(card,locale,story);
  const jpeg=await sharp(Buffer.from(await image.arrayBuffer())).jpeg({quality:85,mozjpeg:true}).toBuffer();
  const caching=card.pending?"private, no-store":versioned?"public, max-age=3600, s-maxage=86400":"public, max-age=60, s-maxage=300";
  return new Response(new Uint8Array(jpeg),{headers:{"Content-Type":"image/jpeg","Cache-Control":caching,"Content-Language":locale,"X-Share-Rendered-Title":encodeURIComponent(card.title),"X-Content-Type-Options":"nosniff"}});
}
