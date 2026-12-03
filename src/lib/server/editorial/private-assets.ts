import "server-only";
import { randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { BlobConflictError, readJsonBlob, writeJsonBlob, r2Client, r2Config } from "@/lib/server/json-blob";
import { coverVideoHeaderMatches, coverVideoImportPlan, isCoverVideoUrl } from "@/lib/cover-motion";
import { assertEnabled, editorialBase, EditorialError, requireScope, type Principal } from "./config";
import { sealBytes, unsealBytes, sha256 } from "./crypto";

const MAX=100*1024*1024;
const types:Record<string,string[]>={"image/jpeg":["jpg","jpeg"],"image/png":["png"],"image/webp":["webp"],"image/avif":["avif"],"image/gif":["gif"],"video/mp4":["mp4"],"video/webm":["webm"],"video/quicktime":["mov"],"application/pdf":["pdf"]};
export type PrivateAsset={id:string;key:string;name:string;mime:string;size:number;iv:string;tag:string;sha256:string;clientId:string};
export const assetPath=(a:PrivateAsset)=>`/api/editorial/assets/${a.id}/${encodeURIComponent(a.name)}`;
export const readPrivateAsset=(id:string)=>readJsonBlob<PrivateAsset>(`editorial-asset-${id}`);
function storage(){const config=r2Config();if(!config)throw new EditorialError("storage","R2 indisponible.",503);return {config,client:r2Client(config)};}
export async function storePrivateAsset(principal:Principal,input:{bytes:Uint8Array;name:string;mime:string;fileId:string}){
  assertEnabled(true);requireScope(principal,"editorial:media");
  const name=input.name.replace(/[^a-zA-Z0-9._-]/g,"-").slice(-160), extension=name.split(".").at(-1)?.toLowerCase()??"";
  if(!types[input.mime]?.includes(extension)||!input.bytes.length||input.bytes.length>MAX)throw new EditorialError("file_type","Image, vidéo ou PDF de 100 Mo maximum requis.");
  const digest=sha256(`${principal.clientId}:${input.fileId}`),id=`${digest.slice(0,8)}-${digest.slice(8,12)}-4${digest.slice(13,16)}-a${digest.slice(17,20)}-${digest.slice(20,32)}`;
  const old=await readPrivateAsset(id);
  const hash=sha256(input.bytes);
  if(old){if(old.sha256!==hash||old.mime!==input.mime)throw new EditorialError("file_conflict","Ce fichier a déjà été importé avec un autre contenu.",409);return {assetId:old.id,url:`${editorialBase()}${assetPath(old)}`,name:old.name,mime:old.mime,size:old.size,privateUntilPublished:true,replayed:true};}
  const prefix=process.env.R2_STORE_PREFIX?.startsWith("patrick-roziel/sandbox/")?`${process.env.R2_STORE_PREFIX}/assets`:"patrick-roziel/editorial-private-assets";
  const key=`${prefix}/${id}-${randomUUID()}.bin`,encrypted=sealBytes(input.bytes,key),{config,client}=storage();
  await client.send(new PutObjectCommand({Bucket:config.bucket,Key:key,Body:encrypted.body,ContentType:"application/octet-stream",CacheControl:"no-store",IfNoneMatch:"*"}));
  const asset:PrivateAsset={id,key,name,mime:input.mime,size:input.bytes.length,iv:encrypted.iv,tag:encrypted.tag,sha256:hash,clientId:principal.clientId};
  try{await writeJsonBlob(`editorial-asset-${id}`,asset,{etag:null});}catch(error){
    if(!(error instanceof BlobConflictError))throw error;
    const winner=await readPrivateAsset(id);
    if(!winner||winner.sha256!==hash||winner.mime!==input.mime)throw new EditorialError("file_conflict","Import concurrent à vérifier.",409);
    return {assetId:id,url:`${editorialBase()}${assetPath(winner)}`,name:winner.name,mime:winner.mime,size:winner.size,privateUntilPublished:true,replayed:true};
  }
  return {assetId:id,url:`${editorialBase()}${assetPath(asset)}`,name,mime:input.mime,size:asset.size,privateUntilPublished:true,replayed:false,coverCompatible:false as const};
}
async function storePublicCover(input:{bytes:Uint8Array;name:string;extension:"mp4"|"webm";contentType:"video/mp4"|"video/webm"}){
  const {config,client}=storage();
  const hash=sha256(input.bytes);
  const prefix=process.env.R2_STORE_PREFIX?.startsWith("patrick-roziel/sandbox/")?`${process.env.R2_STORE_PREFIX}/covers`:"patrick-roziel/social";
  const key=`${prefix}/${hash}.${input.extension}`;
  const origin=(process.env.R2_PUBLIC_URL??"https://media.patrickroziel.com").replace(/\/$/,"");
  const url=`${origin}/${key}`;
  if(!isCoverVideoUrl(url))throw new EditorialError("cover_video","L’adresse publique produite n’est pas une couverture animée utilisable.",503);
  let replayed=false;
  try{
    await client.send(new PutObjectCommand({Bucket:config.bucket,Key:key,Body:input.bytes,ContentType:input.contentType,CacheControl:"public, max-age=31536000, immutable",IfNoneMatch:"*"}));
  }catch(error){
    const status=(error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if(status!==412)throw error;
    replayed=true;
  }
  const name=input.name.replace(/[^a-zA-Z0-9._-]/g,"-").slice(-160)||`cover.${input.extension}`;
  return {assetId:hash.slice(0,32),url,coverVideoUrl:url,coverVideoName:name,name,mime:input.contentType,size:input.bytes.length,privateUntilPublished:false,replayed,coverCompatible:true as const};
}
function trustedFileUrl(value:string){
  const u=new URL(value),h=u.hostname.toLowerCase();
  const allowed=h==="files.oaiusercontent.com"||h.endsWith(".oaiusercontent.com")||h==="files.openai.com"||h==="chatgpt.com"||/^oais(?:dmnt|dsor)pr[a-z0-9-]*\.blob\.core\.windows\.net$/.test(h)||/^oais(?:dmnt|dsor)pr[a-z0-9-]*aws\.s3(?:\.[a-z0-9-]+)?\.amazonaws\.com$/.test(h);
  if(u.protocol!=="https:"||u.username||u.password||u.port||!allowed)throw new EditorialError("file_source","Utiliser une pièce jointe fournie par ChatGPT.");return u;
}
export async function importChatGptFile(principal:Principal,input:{file:{download_url:string;file_id:string;mime_type?:string;file_name?:string};name?:string;mime?:string}){
  assertEnabled(true);requireScope(principal,"editorial:media");
  const download=input.file?.download_url?.trim()??"";
  const fileId=input.file?.file_id?.trim()??"";
  if(!download.startsWith("https://"))throw new EditorialError("file_reference",fileId?`ChatGPT n’a transmis que l’identifiant ${fileId}. Cet identifiant ne contient pas les octets du fichier. Il faut rappeler cet outil en joignant l’image au paramètre file, afin que ChatGPT ajoute download_url. Une URL https publique s’importe avec editorial_import_url.`:"Pièce jointe incomplète : download_url est requis.");
  let url=trustedFileUrl(download), response:Response|undefined;
  for(let i=0;i<4;i++){
    response=await fetch(url,{redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(30000)});
    if([301,302,303,307,308].includes(response.status)){const location=response.headers.get("location");if(!location)throw new EditorialError("file_download","Téléchargement indisponible.");url=trustedFileUrl(new URL(location,url).toString());continue;}break;
  }
  if(!response?.ok||!response.body||Number(response.headers.get("content-length"))>MAX)throw new EditorialError("file_download","Pièce jointe indisponible ou trop volumineuse.");
  const chunks:Uint8Array[]=[];let size=0;const reader=response.body.getReader();
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX){await reader.cancel();throw new EditorialError("file_size","Maximum 100 Mo.");}chunks.push(value);}}finally{reader.releaseLock();}
  const bytes=Buffer.concat(chunks);
  const name=input.name??input.file.file_name??"file";
  const mime=input.mime??input.file.mime_type??response.headers.get("content-type")?.split(";")[0]??"";
  const plan=coverVideoImportPlan({name,mime,size:bytes.length});
  if(plan && "extension" in plan && coverVideoHeaderMatches(bytes,plan.extension))return storePublicCover({bytes,name,extension:plan.extension,contentType:plan.contentType});
  const stored=await storePrivateAsset(principal,{bytes,name,mime,fileId:input.file.file_id});
  if(plan && "refused" in plan)return {...stored,coverCompatible:false as const,coverVideoUrl:null,message:plan.refused};
  if(plan && "extension" in plan)return {...stored,coverCompatible:false as const,coverVideoUrl:null,message:"Ce fichier n’a pas l’en-tête d’un MP4 ou d’un WebM. Il n’est pas publié comme couverture animée."};
  return stored;
}
export async function readPrivateAssetBytes(asset:PrivateAsset){
  const {config,client}=storage();const response=await client.send(new GetObjectCommand({Bucket:config.bucket,Key:asset.key}));
  if(response.ContentLength!==asset.size)throw new EditorialError("file_integrity","Fichier incomplet.",503);
  const bytes=unsealBytes(await response.Body!.transformToByteArray(),asset.key,asset.iv,asset.tag);
  if(sha256(bytes)!==asset.sha256)throw new EditorialError("file_integrity","Fichier invalide.",503);return bytes;
}
