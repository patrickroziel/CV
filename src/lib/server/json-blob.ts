import "server-only";

import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { seal, unseal } from "@/lib/server/editorial/crypto";

const chains = new Map<string, Promise<unknown>>();

export function r2Config() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucket = process.env.R2_BUCKET_NAME?.trim() ?? "";
  // The migration Worker must never be given access to the production store,
  // even if production credentials are accidentally copied into its settings.
  if (process.env.CLOUDFLARE_MIGRATION === "1" &&
      (bucket !== "patrickroziel-staging-content" ||
       !/^patrick-roziel\/sandbox\/[a-zA-Z0-9_-]+$/.test(process.env.R2_STORE_PREFIX ?? ""))) return null;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket };
}

export function blobReady() {
  return r2Config() !== null;
}

export function r2Client(config: NonNullable<ReturnType<typeof r2Config>>) {
  return new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
}

function r2Key(name: string) {
  const safe = name.replace(/[^a-z0-9_-]/gi, "");
  const prefix = process.env.R2_STORE_PREFIX ?? "patrick-roziel/stores";
  if (!/^patrick-roziel\/(?:stores|sandbox\/[a-zA-Z0-9_-]+)$/.test(prefix)) throw new Error("Espace R2 invalide.");
  return `${prefix}/${safe || "portfolio"}.json`;
}

export function enqueue<T>(key: string, job: () => Promise<T>): Promise<T> {
  const previous = chains.get(key) ?? Promise.resolve();
  const run = previous.then(job, job);
  chains.set(key, run.then(() => undefined, () => undefined));
  return run;
}

function missingObject(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String(error.name) : "";
  const code = "$metadata" in error
    ? (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
    : 0;
  return name === "NoSuchKey" || name === "NotFound" || code === 404;
}

export class BlobConflictError extends Error { constructor() { super("Le contenu a changé. Relire la dernière version avant de sauvegarder."); } }
export type VersionedBlob<T> = { value: T; etag: string };

export async function readJsonBlobVersioned<T>(name: string): Promise<VersionedBlob<T> | null> {
  const config = r2Config();
  if (!config) return null;
  try {
    const result = await r2Client(config).send(new GetObjectCommand({
      Bucket: config.bucket,
      Key: r2Key(name),
    }));
    const text = await result.Body?.transformToString();
    if (!text) return null;
    if (!result.ETag) throw new Error("Version R2 manquante.");
    return { value: unseal<T>(JSON.parse(text), r2Key(name)), etag: result.ETag };
  } catch (error) {
    if (missingObject(error)) return null;
    throw error;
  }
}

export async function readJsonBlob<T>(name: string): Promise<T | null> {
  return (await readJsonBlobVersioned<T>(name))?.value ?? null;
}

export async function writeJsonBlob(name: string, value: unknown, condition?: { etag: string | null }) {
  const config = r2Config();
  if (!config) throw new Error("Cloudflare R2 n’est pas configuré.");
  // Editorial secrets/backups are encrypted even when the media bucket is public.
  // Existing portfolio documents remain readable; the next save encrypts them.
  // The media domain is public. Every JSON store, including pending comments
  // and reaction identifiers, must therefore be encrypted once configured.
  const protect = name.startsWith("editorial-") || Boolean(process.env.EDITORIAL_CRYPTO_KEY);
  const body = JSON.stringify(protect ? seal(value, r2Key(name)) : value);
  try { await r2Client(config).send(new PutObjectCommand({
    Bucket: config.bucket,
    Key: r2Key(name),
    Body: body,
    ContentType: "application/json",
    CacheControl: "no-store",
    ...(condition ? condition.etag ? { IfMatch: condition.etag } : { IfNoneMatch: "*" } : {}),
  })); } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 412 || status === 409) throw new BlobConflictError();
    throw error;
  }

  if(name==="portfolio" && process.env.MODULAR_SHADOW==="encrypted-v2" &&
     process.env.CLOUDFLARE_MIGRATION==="1" && config.bucket==="patrickroziel-staging-content" &&
     process.env.R2_STORE_PREFIX==="patrick-roziel/sandbox/editorial-shadow-v2" &&
     process.env.EDITORIAL_CRYPTO_KEY){
    // Isolate failures after the canonical conditional commit. Never retry that commit.
    try {
      const {after}=await import("next/server");
      after(async()=>{
        for(let attempt=0;attempt<3;attempt++)try {
          const {publishShadow}=await import("./shadow-publish");
          const {publicPortfolio}=await import("./portfolio-db");
          const latest=await readJsonBlob<import("./portfolio-db").StoredContent>("portfolio");
          if(!latest)return;
          const root="editorial-shadow-v2-";
          const changed=await publishShadow({
            current:()=>readJsonBlobVersioned(root+"current"),
            create:async(id,content)=>{
              try {await writeJsonBlob(root+id,content,{etag:null})}
              catch(e){
                if(!(e instanceof BlobConflictError))throw e;
                const existing=await readJsonBlob(root+id);
                if(JSON.stringify(existing)!==JSON.stringify(content))throw e;
              }
            },
            activate:async(manifest,etag)=>{
              const source=await readJsonBlob<import("./portfolio-db").StoredContent>("portfolio");
              if(source?.revision!==manifest.revision)throw new BlobConflictError();
              await writeJsonBlob(root+"current",manifest,{etag});
            }
          },publicPortfolio(latest.data),latest.revision);
          console.info("shadow-v2",latest.revision,changed.length);
          return;
        } catch {if(attempt===2)console.error("shadow-v2: staged projection needs retry")}
      });
    } catch {console.error("shadow-v2: scheduling failed")}
  }
}
