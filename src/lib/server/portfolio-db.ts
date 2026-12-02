import "server-only";

import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { normalizeGhostPages } from "@/lib/ghost-pages";
import { normalizeLightNotes } from "@/lib/lights";
import { concealHiddenPost } from "@/lib/post-publication";
import { BlobConflictError, blobReady, readJsonBlob, readJsonBlobVersioned, writeJsonBlob } from "@/lib/server/json-blob";
import { DEFAULT_PORTFOLIO } from "@/lib/defaults";
import { readCacheableSnapshot } from "@/lib/server/cacheable-snapshot";
import type { PortfolioData } from "@/lib/types";

type Snapshot = { data: PortfolioData | null; revision: number; savedAt: number; writeSeq: number };
export type StoredContent = { revision: number; savedAt?: number; writeSeq?: number; data: PortfolioData; editorialReceipts?: Record<string, { requestHash: string; postId: string; version: string; backupId: string; revision: number }> };
export type PortfolioSource = "r2" | "snapshot";
export type LoadedPortfolio = { data: PortfolioData; revision: number; writeSeq: number; storage: PortfolioSource };

const PUBLIC_CACHE_TAG = "portfolio-public";
const CONTENT_KEY = "portfolio";

async function readContent(): Promise<Snapshot | null> {
  const stored = await readJsonBlob<StoredContent>(CONTENT_KEY);
  if (!stored?.data || typeof stored.revision !== "number") return null;
  return {
    data: stored.data,
    revision: stored.revision,
    savedAt: typeof stored.savedAt === "number" ? stored.savedAt : 0,
    writeSeq: typeof stored.writeSeq === "number" ? stored.writeSeq : 0,
  };
}

export function invalidatePublicPortfolio() {
  try {
    revalidateTag(PUBLIC_CACHE_TAG, { expire: 0 });
    revalidatePath("/api/portfolio");
    revalidatePath("/notes");
    revalidatePath("/air");
    revalidatePath("/lights");
    revalidatePath("/work");
    revalidatePath("/notes/[id]", "page");
    revalidatePath("/air/[id]", "page");
    revalidatePath("/g/[slug]", "page");
    revalidatePath("/sitemap.xml");
  } catch {
    // Best-effort outside a request.
  }
}

const readCachedPublicSnapshot = unstable_cache(
  async (): Promise<Snapshot> => {
    const saved = await readCacheableSnapshot<Snapshot>(
      blobReady() || process.env.VERCEL_ENV === "production",
      readContent,
      () => ({ data: DEFAULT_PORTFOLIO, revision: 1, savedAt: 0, writeSeq: 0 }),
    );
    return { ...saved, data: publicPortfolio(saved.data ?? DEFAULT_PORTFOLIO) };
  },
  ["portfolio-public-v3"],
  { revalidate: 3600, tags: [PUBLIC_CACHE_TAG] }
);

/** Public pages share one cached snapshot. A save invalidates the tag immediately. */
export async function readPublicPortfolio(): Promise<Snapshot> {
  return readCachedPublicSnapshot();
}

/** The site content lives on Cloudflare R2. */
export async function loadPortfolio(): Promise<LoadedPortfolio> {
  let saved: Snapshot | null = null;
  try {
    saved = await readContent();
  } catch {
    saved = null;
  }
  if (saved?.data) {
    return { data: saved.data, revision: saved.revision, writeSeq: saved.writeSeq, storage: "r2" };
  }
  return { data: DEFAULT_PORTFOLIO, revision: 1, writeSeq: 0, storage: "snapshot" };
}

function safeRevision(value: number) {
  if (!Number.isFinite(value) || value < 0 || value > 2_000_000_000) return 0;
  return Math.floor(value);
}

export async function savePortfolio(data: PortfolioData, expectedRevision: number, writeSeq = 0): Promise<{ revision: number; writeSeq: number; stale: boolean }> {
  const requestedSeq = Number.isSafeInteger(writeSeq) && writeSeq > 0 ? writeSeq : 0;
  // All writers share the same R2 compare-and-swap, including the back office.
  // Never replace the live document with the fallback snapshot after a read error.
  const current = await readJsonBlobVersioned<StoredContent>(CONTENT_KEY, { includeEncryption: true });
  if (current && current.value.revision !== expectedRevision) throw new BlobConflictError();
  const knownSeq = current?.value.writeSeq ?? 0;
  // Preserve the migration from legacy plaintext when encryption is configured.
  // A true no-op does not need a new revision, a conditional R2 write or ISR invalidation.
  if (current && (!process.env.EDITORIAL_CRYPTO_KEY || current.encrypted === true)
      && JSON.stringify(current.value.data) === JSON.stringify(data)) {
    return { revision: current.value.revision, writeSeq: knownSeq, stale: false };
  }
  const nextSeq = Math.max(requestedSeq, knownSeq + 1);
  const nextRevision = safeRevision(current?.value.revision ?? expectedRevision) + 1;
  const savedAt = Date.now();
  await writeJsonBlob(CONTENT_KEY, { ...current?.value, revision: nextRevision, savedAt, writeSeq: nextSeq, data } satisfies StoredContent, { etag: current?.etag ?? null });
  invalidatePublicPortfolio();
  return { revision: nextRevision, writeSeq: nextSeq, stale: false };
}

export function publicPortfolio(data: PortfolioData): PortfolioData {
  return {
    ...data,
    socialPosts: (data.socialPosts ?? [])
      .filter((post) => post.visible !== false)
      .map((post) => concealHiddenPost(post)),
    ghostPages: normalizeGhostPages(data.ghostPages).filter((page) => page.visible),
    lightNotes: normalizeLightNotes(data.lightNotes).filter((note) => note.visible),
  };
}
