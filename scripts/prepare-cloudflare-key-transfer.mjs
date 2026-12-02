// Owner-authorized recovery runner. No production writes, no plaintext key output.
// Run only from a reviewed, isolated Vercel Preview that has the existing migration key.
import { createDecipheriv, createHash, createPublicKey, publicEncrypt, constants } from "node:crypto";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const SOURCE_BUCKET = "patrickroziel-media";
const DEST_BUCKET = "patrickroziel-staging-content";
const CORE = ["patrick-roziel/stores/portfolio.json", "patrick-roziel/stores/reactions.json"];

export function verifyExistingKey(key, envelope, context) {
  assert.equal(key.length, 32);
  assert.equal(envelope.encrypted, "pr-aes256gcm-v1");
  const iv = Buffer.from(envelope.iv, "base64");
  const tag = Buffer.from(envelope.tag, "base64");
  assert.equal(iv.length, 12);
  assert.equal(tag.length, 16);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(tag);
  const clear = Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, "base64")), decipher.final()]);
  try { return JSON.parse(clear.toString("utf8")); } finally { clear.fill(0); }
}

export function wrapForRecipient(key, publicPem, expectedFingerprint) {
  assert.equal(key.length, 32);
  const pub = createPublicKey(publicPem);
  assert.equal(pub.asymmetricKeyType, "rsa");
  assert.ok(pub.asymmetricKeyDetails.modulusLength >= 3072);
  const recipient = createHash("sha256").update(pub.export({type:"spki",format:"der"})).digest("hex");
  assert.match(expectedFingerprint, /^[a-f0-9]{64}$/);
  assert.equal(recipient, expectedFingerprint);
  const ciphertext = publicEncrypt({ key:pub, padding:constants.RSA_PKCS1_OAEP_PADDING, oaepHash:"sha256" }, key);
  return {format:"pr-key-transfer-rsa-oaep-sha256-v1", recipient, ciphertext:ciphertext.toString("base64")};
}

async function main() {
  assert.equal(process.env.VERCEL_ENV, "preview");
  assert.equal(process.env.VERCEL_GIT_COMMIT_REF, "codex/editorial-mcp");
  assert.match(process.env.R2_STORE_PREFIX ?? "", /^patrick-roziel\/sandbox\/[a-zA-Z0-9_-]+$/);
  assert.equal(process.env.R2_BUCKET_NAME, SOURCE_BUCKET);
  const exportWrapped = process.argv[2] === "--export-wrapped-key";
  assert.ok(process.argv.length === 2 || (exportWrapped && process.argv.length === 3));
  const key = Buffer.from(process.env.EDITORIAL_PRODUCTION_MIGRATION_KEY ?? "", "base64");
  assert.equal(key.length, 32);
  const { S3Client, GetObjectCommand, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const account = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
  assert.match(account, /^[a-f0-9]{32}$/);
  const endpoint = "https://" + account + ".r2.cloudflarestorage.com";
  const makeClient = (accessKeyId, secretAccessKey) => {
    assert.ok(accessKeyId && secretAccessKey);
    return new S3Client({region:"auto",endpoint,credentials:{accessKeyId,secretAccessKey}});
  };
  const src = makeClient(process.env.R2_ACCESS_KEY_ID,process.env.R2_SECRET_ACCESS_KEY);
  let dst;
  try {
    for (const context of CORE) {
      const o = await src.send(new GetObjectCommand({Bucket:SOURCE_BUCKET,Key:context}));
      const raw = await o.Body.transformToString();
      const verified = verifyExistingKey(key, JSON.parse(raw), context);
      assert.ok(verified && typeof verified === "object");
      if (context.endsWith("/portfolio.json")) assert.ok(Number.isSafeInteger(verified.revision) && verified.data && Array.isArray(verified.data.socialPosts));
    }
    console.log("MIGRATION_KEY_VERIFIED_CORE_RECORDS", CORE.length);
    if (!exportWrapped) return;
    // A separate destination credential must be restricted to the PRIVATE staging bucket.
    // The pinned public key/fingerprint must be verified out-of-band before the runner is authorized.
    assert.notEqual(process.env.MIGRATION_DEST_ACCESS_KEY_ID, process.env.R2_ACCESS_KEY_ID);
    const wrapper = wrapForRecipient(key, process.env.MIGRATION_RECIPIENT_PUBLIC_PEM ?? "", process.env.MIGRATION_RECIPIENT_SHA256 ?? "");
    dst = makeClient(process.env.MIGRATION_DEST_ACCESS_KEY_ID,process.env.MIGRATION_DEST_SECRET_ACCESS_KEY);
    const objectKey = "archives/key-transfer-v1/" + wrapper.recipient + ".json";
    const body = JSON.stringify(wrapper);
    await dst.send(new PutObjectCommand({Bucket:DEST_BUCKET,Key:objectKey,Body:body,ContentType:"application/json",CacheControl:"no-store",IfNoneMatch:"*"}));
    const saved = await dst.send(new GetObjectCommand({Bucket:DEST_BUCKET,Key:objectKey}));
    assert.equal(await saved.Body.transformToString(), body);
    console.log("WRAPPED_KEY_TRANSFER_VERIFIED");
  } finally { key.fill(0);src.destroy();dst?.destroy(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => { console.error("RECOVERY_FAILED_NO_SECRET_OUTPUT"); process.exitCode = 1; });
}
