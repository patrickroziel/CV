import "server-only";
import { randomUUID } from "node:crypto";
import { HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2Client, r2Config } from "@/lib/server/json-blob";
import { assertEnabled, EditorialError, requireScope, type Principal } from "./config";
import { editorialStore } from "./adapter";

const MIME_EXTENSIONS:Record<string,string[]>={"image/jpeg":["jpg","jpeg"],"image/png":["png"],"image/webp":["webp"],"image/avif":["avif"],"image/gif":["gif"],"video/mp4":["mp4"],"video/webm":["webm"],"video/quicktime":["mov"],"application/pdf":["pdf"]};
type Ticket={id:string;clientId:string;key:string;type:string;size:number;expiresAt:number;name:string};
function config(){const config=r2Config();if(!config)throw new EditorialError("configuration","Stockage R2 indisponible.",503);return config;}
export async function prepareUpload(principal:Principal,input:{name:string;contentType:string;size:number}){
  assertEnabled(true);requireScope(principal,"editorial:media");
  if(process.env.VERCEL_ENV==="production")throw new EditorialError("private_import_required","Utiliser editorial_import_file pour garder la pièce jointe privée jusqu’à sa publication.",403);
  const extensions=MIME_EXTENSIONS[input.contentType];
  const ext=input.name.split(".").at(-1)?.toLowerCase()??"";
  if(!extensions?.includes(ext) || !Number.isSafeInteger(input.size) || input.size<1 || input.size>100*1024*1024)throw new EditorialError("media_format","Image, vidéo ou PDF de 1 octet à 100 Mo requis ; extension et type doivent correspondre.");
  const publicUrl=process.env.R2_PUBLIC_URL;
  if(!publicUrl || new URL(publicUrl).protocol!=="https:")throw new EditorialError("configuration","Domaine de médias HTTPS manquant.",503);
  const id=randomUUID();
  const prefix=process.env.R2_STORE_PREFIX?.startsWith("patrick-roziel/sandbox/")?`${process.env.R2_STORE_PREFIX}/media`:"patrick-roziel/social/editorial";
  const key=`${prefix}/${id}.${ext}`;
  const ticket:Ticket={id,clientId:principal.clientId,key,type:input.contentType,size:input.size,expiresAt:Date.now()+5*60000,name:input.name};
  await editorialStore.write(`editorial-upload-${id}`,ticket,null);
  const conf=config();
  const uploadUrl=await getSignedUrl(r2Client(conf),new PutObjectCommand({Bucket:conf.bucket,Key:key,ContentType:input.contentType,ContentLength:input.size,IfNoneMatch:"*",CacheControl:"public, max-age=31536000, immutable",...(input.contentType==="application/pdf"?{ContentDisposition:"attachment"}:{})}),{expiresIn:300,signableHeaders:new Set(["content-type","content-length","if-none-match"])});
  return {assetId:id,uploadUrl,method:"PUT",headers:{"Content-Type":input.contentType,"Content-Length":String(input.size),"If-None-Match":"*"},expiresIn:300,instructions:"Envoyer les octets une seule fois à cette URL temporaire, puis appeler editorial_complete_upload. Ne pas publier l’URL d’envoi."};
}
export async function completeUpload(principal:Principal,id:string){
  assertEnabled(true);requireScope(principal,"editorial:media");
  const ticket=(await editorialStore.read<Ticket>(`editorial-upload-${id}`))?.value;
  if(!ticket || ticket.clientId!==principal.clientId || ticket.expiresAt<Date.now())throw new EditorialError("upload_expired","Envoi absent ou expiré.",409);
  const conf=config();const object=await r2Client(conf).send(new HeadObjectCommand({Bucket:conf.bucket,Key:ticket.key}));
  if(object.ContentLength!==ticket.size || object.ContentType!==ticket.type)throw new EditorialError("upload_mismatch","Le fichier envoyé ne correspond pas au fichier annoncé.",409);
  return {assetId:id,url:`${process.env.R2_PUBLIC_URL!.replace(/\/$/,"")}/${ticket.key}`,name:ticket.name,contentType:ticket.type,size:ticket.size,verified:true};
}
