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
