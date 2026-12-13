import { randomUUID } from "node:crypto";
import { assertEnabled } from "../src/lib/server/editorial/config";
import { buildLightPublication, lightPublicationSchema } from "../src/lib/server/editorial/light-publication";
import { readJsonBlobVersioned, writeJsonBlob } from "../src/lib/server/json-blob";
import type { StoredContent } from "../src/lib/server/portfolio-db";
import { youtubeVideoId } from "../src/lib/utils";

async function publish() {
  if (process.env.VERCEL_ENV !== "production") return;
  assertEnabled(true);
  const input = lightPublicationSchema.parse({
    operation: "create", id: "a4c26d00-73ba-4a63-8cfe-202612130901", kind: "video", status: "published",
    textFr: "Un instant à Analipsi, sur la côte nord de la Crète, dans la région d’Héraklion, en Grèce.",
    textEn: "A moment in Analipsi, on the northern coast of Crete, in the Heraklion region of Greece.",
    url: "https://youtu.be/yuvjde4LCZE",
  });
  const current = await readJsonBlobVersioned<StoredContent>("portfolio");
  if (!current || !Number.isSafeInteger(current.value.revision) || !Array.isArray(current.value.data.lightNotes)) {
    throw new Error("Live Lights portfolio required.");
  }
  const doc = current.value;
  const notes = doc.data.lightNotes;
  const existing = notes.find(n => n.id === input.id || (n.kind === "video" && n.url && youtubeVideoId(n.url) === "yuvjde4LCZE"));
  if (existing) {
    if (existing.kind === "video" && existing.url && youtubeVideoId(existing.url) === "yuvjde4LCZE" && existing.visible && existing.text === input.textFr && existing.textEn === input.textEn) return;
    throw new Error("An existing Lights publication requires review.");
  }
  const note = buildLightPublication(input);
  const backupId = randomUUID();
  await writeJsonBlob("editorial-backup-" + backupId, {
    id: backupId, postId: note.id, before: null, createdAt: new Date().toISOString(), snapshot: doc,
  }, { etag: null });
  await writeJsonBlob("portfolio", { ...doc, revision: doc.revision + 1, savedAt: Date.now(),
    writeSeq: (doc.writeSeq ?? 0) + 1, data: { ...doc.data, lightNotes: [note, ...notes] },
  }, { etag: current.etag });
  const saved = (await readJsonBlobVersioned<StoredContent>("portfolio"))?.value.data.lightNotes.find(n => n.id === note.id);
  if (!saved?.visible || saved.url !== note.url || saved.text !== note.text || saved.textEn !== note.textEn) throw new Error("Publication verification failed.");
  console.log("Published and verified Lights post", note.id);
}
publish().catch(err => { console.error(err.message); process.exitCode = 1; });
