import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const VIDEO = "https://media.patrickroziel.com/patrick-roziel/media/1795778443774-ScreenRecording_11-25-2026-19-54-18_1.mov";
const POSTER_FILE = join(dirname(fileURLToPath(import.meta.url)), "posters", "alicia-lights-rtt.jpg");
const POSTER_KEY = "patrick-roziel/media/posters/alicia-lights-rtt.jpg";

function config() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucket = process.env.R2_BUCKET_NAME?.trim() ?? "";
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket };
}
function storeKey() {
  const prefix = process.env.R2_STORE_PREFIX ?? "patrick-roziel/stores";
  if (!/^patrick-roziel\/(?:stores|sandbox\/[a-zA-Z0-9_-]+)$/.test(prefix)) throw new Error("Espace R2 invalide.");
  return `${prefix}/portfolio.json`;
}
function cryptoKey() {
  const bytes = Buffer.from(process.env.EDITORIAL_CRYPTO_KEY ?? "", "base64");
  return bytes.length === 32 ? bytes : null;
}
function seal(value, context, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(context));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return { encrypted: "pr-aes256gcm-v1", iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), ciphertext: ciphertext.toString("base64") };
}
function unseal(value, context, key) {
  if (!value || typeof value !== "object" || !value.encrypted) return value;
  const cipher = createDecipheriv("aes-256-gcm", key, Buffer.from(value.iv, "base64"));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(Buffer.from(value.tag, "base64"));
  return JSON.parse(Buffer.concat([cipher.update(Buffer.from(value.ciphertext, "base64")), cipher.final()]).toString("utf8"));
}
function needsPoster(url, posterUrl) {
  return url === VIDEO && !posterUrl;
}

const r2 = config();
const key = cryptoKey();
if (process.env.VERCEL_ENV !== "production" || !r2 || !key) {
  console.log("posters: skipped");
  process.exit(0);
}
const client = new S3Client({ region: "auto", endpoint: `https://${r2.accountId}.r2.cloudflarestorage.com`, credentials: { accessKeyId: r2.accessKeyId, secretAccessKey: r2.secretAccessKey } });
const name = storeKey();
const current = await client.send(new GetObjectCommand({ Bucket: r2.bucket, Key: name }));
const stored = unseal(JSON.parse(await current.Body.transformToString()), name, key);
const data = stored.data ?? {};
let missing = false;
for (const post of data.socialPosts ?? []) {
  if (needsPoster(post.featuredEmbed?.url, post.featuredEmbed?.posterUrl)) missing = true;
  for (const item of post.inlineMedia ?? []) if (item?.type === "video" && needsPoster(item.url, item.posterUrl)) missing = true;
}
for (const note of data.lightNotes ?? []) if (note?.kind === "video" && needsPoster(note.url, note.posterUrl)) missing = true;
if (!missing) {
  console.log("posters: already present");
  process.exit(0);
}
const bytes = readFileSync(POSTER_FILE);
await client.send(new PutObjectCommand({ Bucket: r2.bucket, Key: POSTER_KEY, Body: bytes, ContentType: "image/jpeg", CacheControl: "public, max-age=31536000, immutable" }));
const posterUrl = `${(process.env.R2_PUBLIC_URL ?? "https://media.patrickroziel.com").replace(/\/$/, "")}/${POSTER_KEY}`;
for (const post of data.socialPosts ?? []) {
  if (needsPoster(post.featuredEmbed?.url, post.featuredEmbed?.posterUrl)) post.featuredEmbed.posterUrl = posterUrl;
  for (const item of post.inlineMedia ?? []) if (item?.type === "video" && needsPoster(item.url, item.posterUrl)) item.posterUrl = posterUrl;
}
for (const note of data.lightNotes ?? []) {
  if (note?.kind === "video" && needsPoster(note.url, note.posterUrl)) {
    note.posterUrl = posterUrl;
    if (!note.thumb) note.thumb = posterUrl;
  }
}
stored.revision = Number(stored.revision ?? 0) + 1;
stored.savedAt = Date.now();
stored.writeSeq = Number(stored.writeSeq ?? 0) + 1;
await client.send(new PutObjectCommand({
  Bucket: r2.bucket,
  Key: name,
  Body: JSON.stringify(seal(stored, name, key)),
  ContentType: "application/json",
  CacheControl: "no-store",
  IfMatch: current.ETag,
}));
console.log("posters: attached", posterUrl);
