// Run from the repository root with esbuild and satori installed in the build environment.
import {readFileSync as read} from "node:fs";
import {build} from "esbuild";
const source=read("src/lib/og/edition-card.tsx","utf8");
const start=source.indexOf("function titleSize(");
const end=source.indexOf("export async function cardResponse");
if(start<0||end<=start||!source.includes("new ImageResponse("))throw Error("Review upstream template");
const files=Object.fromEntries(["water","light","sky","strings"].map(k=>[k,read("public/share/"+k+".jpg","base64")]));
files.Anton=read("src/app/fonts/Anton-Regular.ttf","base64");
files.Manrope=read("src/lib/og/fonts/Manrope.ttf","base64");
const contents='const files='+JSON.stringify(files)+';\n'+read("scripts/cards/studio.tsx","utf8")+
  source.slice(start,end).replace("new ImageResponse(","satori(");
await build({stdin:{contents,loader:"tsx",resolveDir:process.cwd()},bundle:true,jsx:"automatic",platform:"browser",minify:true,legalComments:"inline",outfile:"studio-cards.js"});
