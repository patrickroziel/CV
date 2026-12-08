import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ImageResponse } from "next/og";
import { art } from "@/lib/editions/sections";
import type { Card } from "@/lib/server/share-edition";
import type { NativeLocale } from "@/lib/editions/urls";

const assets = new Map<string,Promise<string>>();
const dataImage = (image:Buffer) => "data:image/jpeg;base64," + image.toString("base64");

function backdrop(name:string) {
  let asset = assets.get(name);
  if (!asset) {
    asset = readFile(path.join(process.cwd(),"public/share",name+".jpg")).then(dataImage);
    assets.set(name,asset);
  }
  return asset;
}

let fonts:Promise<{name:string;data:Buffer;weight:400|600}[]> | undefined;
function loadFonts() {
  return fonts ??= Promise.all([
    readFile(path.join(process.cwd(),"src/app/fonts/Anton-Regular.ttf")).then(data=>({name:"Anton",data,weight:400 as const})),
    readFile(path.join(process.cwd(),"src/lib/og/fonts/Manrope.ttf")).then(data=>({name:"Manrope",data,weight:600 as const})),
  ]);
}

const coverHosts = new Set([
  "patrickroziel.com","media.patrickroziel.com","res.cloudinary.com","i.ytimg.com",
  "img.youtube.com","images.unsplash.com","encrypted-tbn0.gstatic.com","i.scdn.co",
]);

async function coverBytes(url?:string|null) {
  if (!url) return null;
  try {
    const remote = new URL(url);
    if (remote.protocol !== "https:" || !coverHosts.has(remote.hostname) || remote.username || remote.password || remote.port) return null;
    const response = await fetch(url,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(6000)});
    const maxBytes = 16_000_000;
    if (!response.ok || !response.body || Number(response.headers.get("content-length")) > maxBytes) return null;
    const reader = response.body.getReader();
    const chunks:Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const {done,value} = await reader.read();
      if (done) return Buffer.concat(chunks);
      total += value.length;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
}

type Direction = "left" | "right" | "top";
const framing:Record<string,{direction:Direction;y:number}> = {
  "/notes/14a78837-87df-4839-89de-de0d1c610fa1":{direction:"top",y:64},
  "/notes/bd82da90-a940-4a0b-ae6e-9203b124b6fd":{direction:"left",y:118},
};

async function coverFrame(bytes:Buffer|null, width:number, height:number, card:Card) {
  if (!bytes) return null;
  try {
    let source = sharp(bytes,{limitInputPixels:50_000_000}).autoOrient();
    if (card.path === "/notes/bd82da90-a940-4a0b-ae6e-9203b124b6fd" && card.photo?.endsWith("1795716073873-IMG_6816.jpeg")) {
      // Remove the borders of the archival scan before framing the photograph.
      const scan = await source.toBuffer({resolveWithObject:true});
      const margin = Math.round(scan.info.width * 0.066);
      source = sharp(scan.data).extract({left:margin,top:0,width:scan.info.width-2*margin,height:scan.info.height});
    }
    const jpeg = await source.resize(width,height,{fit:"cover",position:"centre"}).jpeg({quality:91}).toBuffer();
    let composition = framing[card.path];
    if (!composition) {
      // Prefer the less visually busy space when it sits off-centre in the photograph.
      const scores = await Promise.all([0,width-Math.floor(width*.38)].map(async left=>{
        const area = await sharp(jpeg).extract({left,top:Math.floor(height*.12),width:Math.floor(width*.38),height:Math.floor(height*.52)}).greyscale().toBuffer();
        const stats = await sharp(area).stats();
        return stats.entropy;
      }));
      composition = {direction:scores[1] + .55 < scores[0]?"right":"left",y:122};
    }
    return {image:dataImage(jpeg),...composition};
  } catch {
    return null;
  }
}

function titleSize(title:string, section:boolean, width:number) {
  if (section) return title.length<9?132:title.length<20?106:86;
  if (width<830) return title.length<17?88:title.length<37?74:title.length<66?57:47;
  return title.length<28?94:title.length<52?79:title.length<76?65:title.length<117?54:45;
}

export async function renderEditionCard(card:Card,locale:NativeLocale,story=false) {
  const [texture,ink,accent] = art[card.kind];
  const width = story?1080:1200, height = story?1920:630;
  const [background,photo,typefaces] = await Promise.all([
    backdrop(texture),coverBytes(card.photo).then(bytes=>coverFrame(bytes,width,story?1120:height,card)),loadFonts(),
  ]);
  const work = card.path === "/work", home = card.kind === "home";
  const section = home || work || ["/notes","/air","/lights","/projets","/plan-du-site"].includes(card.path);
  const cuts = work?await Promise.all([1,2,3].map(n=>backdrop("cut-"+n))):[];
  const heading = card.title.toLocaleUpperCase(locale);
  const pad = story?80:64;
  const direction = story?"left":photo?.direction || "left";
  const textWidth = story?width-2*pad:photo&&direction!=="top"?750:width-2*pad;
  const fontSize = direction==="top"?Math.min(69,titleSize(heading,section,textWidth)):titleSize(heading,section,textWidth);
  const tag = work?"Work / Portfolio":home?"Notes / Scope / Work / Lights":card.label;
  const subtitleSize = card.subtitle.length>155?29:card.subtitle.length>95?34:39;
  const shade = story
    ? "linear-gradient(0deg,#09151c 28%,rgba(9,21,28,.74) 50%,rgba(9,21,28,0) 78%)"
    : photo && direction === "top"
      ? "linear-gradient(180deg,rgba(17,9,13,.87),rgba(17,9,13,.56) 24%,rgba(17,9,13,.12) 48%,rgba(17,9,13,0) 70%)"
      : photo
        ? `linear-gradient(${direction === "right" ? 270 : 90}deg,rgba(8,12,16,.88) 0%,rgba(8,12,16,.68) 34%,rgba(8,12,16,.15) 70%,rgba(8,12,16,0) 95%)`
        : "linear-gradient(90deg,rgba(2,12,18,.84) 0%,rgba(2,12,18,.50) 48%,rgba(2,12,18,.04) 100%)";
  const top = story?670:section?174:photo?.y ?? 127;

  return new ImageResponse(
    <div style={{display:"flex",position:"relative",width,height,color:"#fffaf0",backgroundColor:ink,fontFamily:"Manrope",overflow:"hidden"}}>
      <img src={photo&&!story?photo.image:background} alt="" width={width} height={height} style={{position:"absolute",top:0,left:0,objectFit:"cover"}}/>
      {story&&photo&&<img src={photo.image} alt="" width={width} height={1120} style={{position:"absolute",top:0,left:0}}/>}
      <div style={{display:"flex",position:"absolute",top:0,left:0,width,height,backgroundImage:shade}}/>
      {(!photo||story)&&<div style={{display:"flex",position:"absolute",top:story?110:57,left:pad,alignItems:"center",fontSize:21,letterSpacing:2.4,color:accent}}>
        <div style={{display:"flex",width:36,height:2,marginRight:16,backgroundColor:accent}}/>{tag.toLocaleUpperCase(locale)}
      </div>}
      <div style={{display:"flex",position:"absolute",left:direction==="right"?width-pad-textWidth:pad,top,width:textWidth,flexDirection:"column",alignItems:direction==="right"?"flex-end":"flex-start",textAlign:direction==="right"?"right":"left"}}>
        <div style={{display:"flex",fontFamily:"Anton",fontWeight:400,fontSize,lineHeight:1.04,letterSpacing:fontSize>90?0.25:0}}>
          {heading}
        </div>
        {card.subtitle&&<div style={{display:"flex",fontWeight:600,fontSize:subtitleSize,lineHeight:1.19,marginTop:section?18:15,color:"#fffaf1",maxWidth:textWidth}}>
          {card.subtitle}
        </div>}
      </div>
      {work&&<div style={{display:"flex",position:"absolute",left:pad,top:story?1360:415,gap:7}}>
        {cuts.map((src,i)=><img key={i} src={src} width={110} height={57} alt="" style={{objectFit:"cover",border:"1px solid rgba(246,227,185,.36)"}}/>)}
      </div>}
    </div>,{width,height,fonts:typefaces,headers:card.photo&&!photo?{"X-Share-Fallback":"cover-unavailable"}:undefined});
}

export async function cardResponse(card:Card,locale:NativeLocale,story=false,versioned=false) {
  const image = await renderEditionCard(card,locale,story);
  const jpeg = await sharp(Buffer.from(await image.arrayBuffer())).jpeg({quality:86,mozjpeg:true}).toBuffer();
  const temporary = card.pending || image.headers.has("X-Share-Fallback");
  const caching = temporary?"private, no-store":versioned?"public, max-age=3600, s-maxage=86400":"public, max-age=60, s-maxage=300";
  return new Response(new Uint8Array(jpeg),{headers:{
    "Content-Type":"image/jpeg","Cache-Control":caching,"Content-Language":locale,
    "X-Share-Rendered-Title":encodeURIComponent(card.title),"X-Content-Type-Options":"nosniff",
  }});
}
