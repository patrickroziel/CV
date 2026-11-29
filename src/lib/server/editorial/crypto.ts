import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const sha256 = (value: string | Uint8Array) => createHash("sha256").update(value).digest("hex");
export const opaque = () => randomBytes(32).toString("base64url");

function key() {
  const value = process.env.EDITORIAL_CRYPTO_KEY ?? "";
  const bytes = Buffer.from(value, "base64");
  if (bytes.length !== 32) throw new Error("EDITORIAL_CRYPTO_KEY doit être une clé aléatoire de 32 octets en base64.");
  return bytes;
}

type Envelope = { encrypted: "pr-aes256gcm-v1"; iv: string; tag: string; ciphertext: string };
export function seal(value: unknown, context: string): Envelope {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(context));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return { encrypted: "pr-aes256gcm-v1", iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), ciphertext: ciphertext.toString("base64") };
}
export function unseal<T>(value: unknown, context: string): T {
  if (!value || typeof value !== "object" || !("encrypted" in value)) return value as T;
  const envelope = value as Envelope;
  if (envelope.encrypted !== "pr-aes256gcm-v1") throw new Error("Format chiffré inconnu.");
  const cipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(envelope.iv, "base64"));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(Buffer.from(envelope.tag, "base64"));
  return JSON.parse(Buffer.concat([cipher.update(Buffer.from(envelope.ciphertext, "base64")), cipher.final()]).toString("utf8")) as T;
}
export function sealBytes(value: Uint8Array, context: string) {
  const iv=randomBytes(12), cipher=createCipheriv("aes-256-gcm",key(),iv);
  cipher.setAAD(Buffer.from(context));
  const body=Buffer.concat([cipher.update(value),cipher.final()]);
  return {body,iv:iv.toString("base64"),tag:cipher.getAuthTag().toString("base64")};
}
export function unsealBytes(body: Uint8Array, context: string, iv: string, tag: string) {
  const cipher=createDecipheriv("aes-256-gcm",key(),Buffer.from(iv,"base64"));
  cipher.setAAD(Buffer.from(context));cipher.setAuthTag(Buffer.from(tag,"base64"));
  return Buffer.concat([cipher.update(body),cipher.final()]);
}
