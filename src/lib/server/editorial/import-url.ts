import "server-only";
import { lookup } from "node:dns/promises";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { r2Client, r2Config, readJsonBlob, writeJsonBlob, BlobConflictError } from "@/lib/server/json-blob";
import { assertEnabled, EditorialError, requireScope, type Principal } from "./config";
import { sha256 } from "./crypto";

const MAX = 25 * 1024 * 1024;
type Saved = { url: string; mime: string; size: number; name: string; sha256: string; alt?: string; caption?: string; credit?: string; license?: string };
export type ImportImageInput = { url: string; name?: string; mime?: string; alt?: string; caption?: string; credit?: string; license?: string };
type Net = {
  fetch?: typeof fetch;
  lookup?: (hostname: string) => Promise<{ address: string }[]>;
  publish?: (input: { id: string; bytes: Uint8Array; mime: string; ext: string }) => Promise<string>;
  remember?: (id: string) => Promise<Saved | null>;
  save?: (id: string, value: Saved) => Promise<void>;
};

const clean = (value: string | undefined, max: number) => value?.trim().slice(0, max) || undefined;
function hostAllowed(host: string) {
  const name = host.toLowerCase().replace(/\.+$/, "");
  if (name === "files.openai.com" || name === "chatgpt.com" || name === "cdn.openai.com" || name === "images.openai.com" || name === "lumiere-a.akamaihd.net" || name.endsWith(".oaiusercontent.com")) return true;
  if (/^oais(?:dmnt|dsor)pr[a-z0-9-]*\.blob\.core\.windows\.net$/.test(name) || /^oaidalleapi[a-z0-9]*\.blob\.core\.windows\.net$/.test(name)) return true;
  if (/^oais(?:dmnt|dsor)pr[a-z0-9-]*aws\.s3(?:\.[a-z0-9-]+)?\.amazonaws\.com$/.test(name)) return true;
  return (process.env.EDITORIAL_IMPORT_HOSTS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).some((rule) => rule.startsWith("*.") ? name.endsWith(rule.slice(1)) : name === rule);
}
function blockedAddress(address: string) {
  const value = address.toLowerCase();
  if (value.includes(":")) return value === "::1" || value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe80:") || value.startsWith("::ffff:127.") || value.startsWith("::ffff:10.") || value.startsWith("::ffff:169.254.") || value.startsWith("::ffff:192.168.");
  const parts = value.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}
async function publicTarget(raw: string, resolve: Net["lookup"]) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.port || !hostAllowed(url.hostname)) throw new EditorialError("file_source", "URL d’image non autorisée. Utiliser une image ChatGPT ou un hôte déclaré dans EDITORIAL_IMPORT_HOSTS.");
  const addresses = await (resolve ?? ((hostname) => lookup(hostname, { all: true, verbatim: true })))(url.hostname);
  if (!addresses.length || addresses.some((item) => blockedAddress(item.address))) throw new EditorialError("file_source", "Adresse d’image refusée.");
  return url;
}
function sniffed(bytes: Uint8Array) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { mime: "image/png", ext: "png" };
  const text = Buffer.from(bytes.subarray(0, 16)).toString("ascii");
  if (text.startsWith("GIF87a") || text.startsWith("GIF89a")) return { mime: "image/gif", ext: "gif" };
  if (text.startsWith("RIFF") && Buffer.from(bytes.subarray(8, 12)).toString("ascii") === "WEBP") return { mime: "image/webp", ext: "webp" };
  if (Buffer.from(bytes.subarray(4, 8)).toString("ascii") === "ftyp" && ["avif", "avis"].includes(Buffer.from(bytes.subarray(8, 12)).toString("ascii"))) return { mime: "image/avif", ext: "avif" };
  return null;
}
async function readBody(response: Response) {
  if (!response.ok || !response.body || Number(response.headers.get("content-length") ?? 0) > MAX) throw new EditorialError("file_download", "Image indisponible ou trop volumineuse.");
  const chunks: Uint8Array[] = []; let size = 0; const reader = response.body.getReader();
  try { for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > MAX) { await reader.cancel(); throw new EditorialError("file_size", "Maximum 25 Mo pour un import par URL."); } chunks.push(value); } }
  finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}
async function publishPublic(input: { id: string; bytes: Uint8Array; mime: string; ext: string }) {
  const config = r2Config();
  const base = (process.env.R2_PUBLIC_URL ?? "https://media.patrickroziel.com").replace(/\/$/, "");
  if (!config || new URL(base).protocol !== "https:") throw new EditorialError("storage", "R2 indisponible.", 503);
  const prefix = process.env.R2_STORE_PREFIX?.startsWith("patrick-roziel/sandbox/") ? `${process.env.R2_STORE_PREFIX}/media` : "patrick-roziel/social/editorial";
  const key = `${prefix}/${input.id}.${input.ext}`;
  await r2Client(config).send(new PutObjectCommand({ Bucket: config.bucket, Key: key, Body: input.bytes, ContentType: input.mime, CacheControl: "public, max-age=31536000, immutable" }));
  return `${base}/${key}`;
}
export async function storeVerifiedPublicImage(bytes: Uint8Array, publish?: (input: { id: string; bytes: Uint8Array; mime: string; ext: string }) => Promise<string>) {
  const kind = sniffed(bytes);
  if (!kind) throw new EditorialError("file_type", "Image de prévisualisation invalide.");
  const digest = sha256(bytes);
  const id = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-a${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
  return (publish ?? publishPublic)({ id, bytes, mime: kind.mime, ext: kind.ext });
}

export async function importAuthorizedImage(principal: Principal, input: ImportImageInput, net: Net = {}) {
  assertEnabled(true); requireScope(principal, "editorial:media");
  const request = net.fetch ?? fetch;
  let current = await publicTarget(input.url, net.lookup);
  let response: Response | undefined;
  for (let hop = 0; hop < 4; hop++) {
    response = await request(current, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(20000) });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get("location");
    if (!location) throw new EditorialError("file_download", "Redirection d’image incomplète.");
    current = await publicTarget(new URL(location, current).toString(), net.lookup);
    response = undefined;
  }
  if (!response) throw new EditorialError("file_download", "Téléchargement d’image indisponible.");
  const bytes = await readBody(response);
  const kind = sniffed(bytes);
  if (!kind) throw new EditorialError("file_type", "Le fichier téléchargé n’est pas une image JPEG, PNG, WebP, AVIF ou GIF.");
  const digest = sha256(bytes);
  const id = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-a${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
  const remember = net.remember ?? ((assetId) => readJsonBlob<Saved>(`editorial-public-image-${assetId}`));
  const save = net.save ?? ((assetId, value) => writeJsonBlob(`editorial-public-image-${assetId}`, value, { etag: null }).then(() => undefined));
  const saved = await remember(id);
  const alt = clean(input.alt, 300), caption = clean(input.caption, 300), credit = clean(input.credit, 300), license = clean(input.license, 120);
  const name = (clean(input.name, 160) ?? `image.${kind.ext}`).replace(/[^a-zA-Z0-9._-]/g, "-").replace(/\.[^.]+$/, `.${kind.ext}`);
  const url = saved?.sha256 === digest ? saved.url : await (net.publish ?? publishPublic)({ id, bytes, mime: kind.mime, ext: kind.ext });
  if (!saved) { try { await save(id, { url, mime: kind.mime, size: bytes.length, name, sha256: digest, ...(alt ? { alt } : {}), ...(caption ? { caption } : {}), ...(credit ? { credit } : {}), ...(license ? { license } : {}) }); } catch (error) { if (!(error instanceof BlobConflictError)) throw error; } }
  const mediaId = `media_${digest.slice(0, 32)}`;
  const inline = { id: mediaId, type: "image" as const, url, ...(alt ? { alt } : {}), ...(caption ? { caption } : {}), ...(credit ? { credit } : {}), ...(license ? { license } : {}) };
  return { assetId: id, url, name, mime: kind.mime, size: bytes.length, public: true, replayed: Boolean(saved), alt, caption, credit, license, marker: `[[MEDIA:${mediaId}]]`, inline, cover: { bookCoverUrl: url, bookCoverName: name, coverSource: "cloudflare" as const }, instruction: "Utiliser inline dans inlineMedia et marker dans le HTML, ou cover pour la couverture. Ne pas réutiliser l’URL source." };
}
