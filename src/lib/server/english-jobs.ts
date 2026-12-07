import "server-only";
import { after } from "next/server";
import { headers } from "next/headers";
import { revalidateTag } from "next/cache";
import { readJsonBlobVersioned, writeJsonBlob, BlobConflictError, blobReady } from "./json-blob";
import { englishPortfolio } from "@/lib/editions/content";
import { textKey, type Dictionary } from "@/lib/editions/text";
import { ENGLISH_STORE, lookupEnglish } from "./english-data";
import { loadPortfolio, publicPortfolio } from "./portfolio-db";
import { translateEditionBatch } from "./translation-handler";

const leaseKey="editorial-english-lease";
let nextTry=0;
async function mergeTranslated(batch:Dictionary) {
  for(let tries=0;tries<4;tries++){
    const current=await readJsonBlobVersioned<Dictionary>(ENGLISH_STORE);
    try {
      await writeJsonBlob(ENGLISH_STORE,{...current?.value,...batch},{etag:current?.etag??null});
      revalidateTag("english-edition",{expire:0});return;
    } catch(e){if(!(e instanceof BlobConflictError))throw e;}
  }
  throw new Error("English translation memory is busy.");
}
async function run(request:Request,publicationChanged:boolean){
  if(!blobReady())return;
  const now=Date.now();
  if(!publicationChanged && now<nextTry)return;
  const lease=await readJsonBlobVersioned<{until:number;busyUntil:number}>(leaseKey);
  if((lease?.value.busyUntil??0)>now || (!publicationChanged && (lease?.value.until??0)>now))return;
  try {await writeJsonBlob(leaseKey,{busyUntil:now+70_000,until:now+600_000},{etag:lease?.etag??null});}
  catch(e){if(e instanceof BlobConflictError)return;throw e;}
  try{
    const raw=await loadPortfolio();
    if(raw.storage!=="r2")return;
    const saved=(await readJsonBlobVersioned<Dictionary>(ENGLISH_STORE))?.value || {};
    const missing=new Set<string>();
    englishPortfolio(publicPortfolio(raw.data),s=>{const t=lookupEnglish(s,saved);if(!t)missing.add(s);return t||s;});
    const rows=[...missing];
    for(let i=0;i<rows.length && Date.now()-now<48_000;){
      const group:string[]=[];let size=0;
      while(i<rows.length && group.length<55 && (!group.length || size+rows[i].length<6800)){
        const text=rows[i++];if(text.length>27500)continue;group.push(text);size+=text.length;
      }
      if(!group.length)continue;
      const translated=await translateEditionBatch(request,group);
      if(!translated || group.length!==translated.length || translated.some(s=>!s?.trim()))break;
      await mergeTranslated(Object.fromEntries(group.map((s,i)=>[textKey(s),translated[i]])));
    }
  }finally{
    const latest=await readJsonBlobVersioned<{until:number;busyUntil:number}>(leaseKey);
    if(latest?.value.busyUntil===now+70_000)await writeJsonBlob(leaseKey,{busyUntil:0,until:Date.now()+600_000},{etag:latest.etag});
    nextTry=Date.now()+600_000;
  }
}
export function queueEnglish(publicationChanged=false){
  if(process.env.VERCEL_ENV==="preview" && !process.env.R2_STORE_PREFIX?.startsWith("patrick-roziel/sandbox/"))return;
  if(!blobReady() || (!publicationChanged && Date.now()<nextTry))return;
  try{
    const h=headers();
    after(async()=>{
      try {const token=(await h).get("x-vercel-oidc-token");
        const request=new Request("https://patrickroziel.com",{headers:token?{"x-vercel-oidc-token":token}:{}});
        await run(request,publicationChanged);
      }catch{console.error("English edition will retry after the current lease.");}
    });
  }catch{ /* Outside a Next.js request, the next public request can resume the job. */ }
}
