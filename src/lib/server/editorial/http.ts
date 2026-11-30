import { NextResponse } from "next/server";
import { EditorialError, editorialBase } from "./config";
import { BlobConflictError } from "@/lib/server/json-blob";

export const privateHeaders = { "Cache-Control":"private, no-store", "Referrer-Policy":"no-referrer", "X-Content-Type-Options":"nosniff" };
export function errorResponse(error: unknown) {
  if (error instanceof EditorialError) return NextResponse.json({error:error.code,error_description:error.message},{status:error.status,headers:privateHeaders});
  if (error instanceof BlobConflictError) return NextResponse.json({error:"version_conflict",error_description:error.message},{status:409,headers:privateHeaders});
  // Do not serialize SDK errors, storage paths, tokens or stack traces.
  return NextResponse.json({error:"temporarily_unavailable",error_description:"Service éditorial momentanément indisponible."},{status:503,headers:privateHeaders});
}
export async function limitedText(request: Request, max: number) {
  if (Number(request.headers.get("content-length"))>max) throw new EditorialError("too_large","Requête trop volumineuse.",413);
  const reader=request.body?.getReader();
  if (!reader) return "";
  const chunks:Uint8Array[]=[];let bytes=0;
  try {
    for (;;) { const {done,value}=await reader.read(); if(done)break; bytes+=value.byteLength; if(bytes>max) {await reader.cancel();throw new EditorialError("too_large","Requête trop volumineuse.",413);} chunks.push(value); }
  } finally {reader.releaseLock();}
  return Buffer.concat(chunks).toString("utf8");
}
export function validateBrowserOrigin(request: Request) {
  const origin=request.headers.get("origin");
  if (origin!==editorialBase()) throw new EditorialError("origin","Origine interdite.",403);
}
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));

export function returnToClientHtml(redirect: string) {
  const target=new URL(redirect);
  if (target.protocol!=="https:" || target.origin!=="https://chatgpt.com") throw new EditorialError("invalid_redirect_uri","Retour non autorisé.",400);
  const safe=escapeHtml(redirect);
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="0;url=${safe}"><title>Retour à ChatGPT</title><body style="font:20px -apple-system,sans-serif;margin:24px"><main><h1>Connexion acceptée</h1><p>Ne touchez pas la croix. Si ChatGPT ne s’ouvre pas, touchez le bouton.</p><p><a href="${safe}" style="display:block;background:#111;color:#fff;text-align:center;padding:18px;border-radius:12px;text-decoration:none">Revenir à ChatGPT</a></p></main></body></html>`;
}
