import { applyArticleSeo, ArticleSeoError } from "@/lib/seo-article-routes";
import { normalizeScopePlacement, ScopeValidationError, scopePlacementFields, validateScopeCatalog } from "@/lib/server/scope-validation";
import "server-only";
import { cache } from "react";
import { gzip, gunzip } from "node:zlib";
import { promisify } from "node:util";
import {trackEnglishReviews} from "./english-review";
import { validateExplanatoryNotes } from "@/lib/explanatory-notes";

import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { normalizeGhostPages } from "@/lib/ghost-pages";
import { normalizeLightNotes } from "@/lib/lights";
import { concealHiddenPost } from "@/lib/post-publication";
import { BlobConflictError, readJsonBlob, readJsonBlobVersioned, writeJsonBlob } from "@/lib/server/json-blob";
import { DEFAULT_PORTFOLIO } from "@/lib/defaults";
import { mergeMissingLocales, type MaybeLocalized } from "@/lib/i18n-content";
import type { PortfolioData, SocialPost } from "@/lib/types";
import { validatePinChanges } from "@/lib/pinning";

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
    revalidatePath("/");
    revalidatePath("/fr");
    revalidatePath("/notes");
    revalidatePath("/air");
    revalidatePath("/lights");
    revalidatePath("/work");
    revalidatePath("/notes/[id]", "page");
    revalidatePath("/air/[id]", "page");
    revalidatePath("/g/[slug]", "page");
    for (const path of ["/fr/notes","/fr/air","/fr/lights","/fr/work"]) revalidatePath(path);
    for (const path of ["/fr/notes/[id]","/fr/air/[id]","/fr/g/[slug]","/lights/[id]","/fr/lights/[id]"]) revalidatePath(path,"page");
    for(const rubric of ["experiences","power-influence","films","series","music-videos"]) for(const prefix of ["","/fr"]) revalidatePath(`${prefix}/air/${rubric}`);
    for(const path of ["/air/collections/[id]","/air/works/[id]","/fr/air/collections/[id]","/fr/air/works/[id]"]) revalidatePath(path,"page");
    revalidatePath("/sitemap.xml");
  } catch {
    // Best-effort outside a request.
  }
}

async function loadPublicSnapshot(): Promise<Snapshot> {
    const preview = process.env.VERCEL_ENV === "preview";
    const isolated = process.env.R2_STORE_PREFIX?.startsWith("patrick-roziel/sandbox/");
    // Ordinary previews have no reason to decrypt or write the production store.
    if (!preview || isolated) {
      const stored = await readContent();
      if (stored?.data) return {...stored, data:publicPortfolio(stored.data)};
    }
    if (process.env.VERCEL_ENV !== "production") {
      const response = await fetch("https://patrickroziel.com/api/portfolio",{cache:"no-store",signal:AbortSignal.timeout(12000)});
      if (response.ok) {
        const payload = await response.json() as {data?:PortfolioData};
        if(payload.data?.profile && Array.isArray(payload.data.socialPosts)){
          const data=publicPortfolio(payload.data);
          // TEST BRANCH ONLY: synthetic SEO entries in an isolated preview snapshot, no R2 writes.
          if(preview){
            const fixture:SocialPost={id:"fa0f6c30-1a2e-40a6-b274-000000000001",universe:"notes",title:{en:"SEO integration fixture",fr:"Vérification SEO de démonstration"},description:{en:"<p>Preview-only integration test.</p>",fr:"<p>Test d’intégration de préproduction.</p>"},date:"2026-12-26",youtubeUrl:null,fileUrl:null,fileKind:null,fileName:null,category:"Essais",tags:[],visible:true,order:-1000};
            const scopeFixture:SocialPost={...fixture,id:"fa0f6c30-1a2e-40a6-b274-000000000002",universe:"air",category:"Parcours",title:{en:"SEO scope fixture",fr:"Démonstration SEO Scope"}};
            const notes=applyArticleSeo(fixture,null,data.socialPosts);
            const scope=applyArticleSeo(scopeFixture,null,[...data.socialPosts,notes]);
            const existing=data.socialPosts.find(p=>p.id==="e8ab85b1-169d-48e5-9ed1-f078a475a4c9");
            if(existing){
              const edited=applyArticleSeo({...existing},existing,data.socialPosts,{slugEn:"angel-seo-fixture",slugFr:"ange-seo-fixture",titleEn:"SEO fixture title EN",titleFr:"Titre SEO de démonstration FR",descriptionEn:"SEO fixture description EN",descriptionFr:"Description SEO de démonstration FR"});
              data.socialPosts=data.socialPosts.map(p=>p.id===edited.id?edited:p);
            }
            data.socialPosts.push(notes,scope);
          }
          return {data,revision:0,savedAt:0,writeSeq:0};
        }
      }
    }
    throw new Error("Public portfolio unavailable.");
}

// The public JSON exceeds the Next data cache entry limit. Compress only the
// cached copy. Keep the existing tag, expiry and immediate save invalidation.
const compress = promisify(gzip);
const decompress = promisify(gunzip);
const readCachedPublicSnapshot = unstable_cache(
  async () => {
    const json = JSON.stringify(await loadPublicSnapshot());
    return (await compress(json, {level: 3})).toString("base64");
  },
  ["portfolio-public-gzip-v2-seo-test-branch"],
  { revalidate: 300, tags: [PUBLIC_CACHE_TAG] }
);

/** Public pages share one cached snapshot. A save invalidates the tag immediately. */
export const readPublicPortfolio = cache(async (): Promise<Snapshot> => {
  const packed = await readCachedPublicSnapshot();
  return JSON.parse((await decompress(Buffer.from(packed, "base64"))).toString("utf8"));
});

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
  if(process.env.VERCEL_ENV==="preview" && !process.env.R2_STORE_PREFIX?.startsWith("patrick-roziel/sandbox/")) throw new ScopeValidationError("L’écriture en préproduction exige un espace de stockage isolé.");
  const requestedSeq = Number.isSafeInteger(writeSeq) && writeSeq > 0 ? writeSeq : 0;
  // All writers share the same R2 compare-and-swap, including the back office.
  // Never replace the live document with the fallback snapshot after a read error.
  const current = await readJsonBlobVersioned<StoredContent>(CONTENT_KEY);
  if (current && current.value.revision !== expectedRevision) throw new BlobConflictError();
  const knownSeq = current?.value.writeSeq ?? 0;
  const nextSeq = Math.max(requestedSeq, knownSeq + 1);
  const nextRevision = safeRevision(current?.value.revision ?? expectedRevision) + 1;
  const savedAt = Date.now();
  const previousPosts=new Map(current?.value.data.socialPosts.map(p=>[p.id,p]));
  const previousCatalog=current?.value.data.scopeCatalog;
  const scopeCatalog=data.scopeCatalog ?? previousCatalog;
  const posts=data.socialPosts.map(post=>{
    const before=previousPosts.get(post.id);
    // Older and partial clients omit fields. Absence preserves stored values;
    // explicit null/empty values remain the only way to clear a supported field.
    const retained=before?Object.fromEntries([
      ...Object.keys(scopePlacementFields),
      "pinned","pinnedAt","seo",
      "description","title","subtitle","articleSubtitle","noticeIntro","noticeReply",
      "inlineMedia","featuredEmbed","youtubeUrl","bookCoverUrl","bookCoverName","coverSource",
      "coverVideoUrl","coverVideoName","fileUrl","fileKind","fileName","bookPdfUrl","bookPdfName",
    ].filter(k=>!(k in post) && k in before).map(k=>[k,before[k as keyof typeof before]])):{};
    const merged={...retained,...(!("explanatoryNotes" in post) && before?.explanatoryNotes ? {explanatoryNotes:before.explanatoryNotes} : {}),...post} as SocialPost;
    if(before){
      for(const field of ["title","subtitle","articleSubtitle","description","noticeIntro","noticeReply"] as const){
        if(merged[field]!==undefined && before[field]!==undefined) Object.assign(merged,{[field]:mergeMissingLocales(merged[field] as MaybeLocalized,before[field] as MaybeLocalized)});
      }
    }
    return merged;
  });
  const catalog=validateScopeCatalog(scopeCatalog,posts);
  const allocated = [...posts];
  const updated=posts.map((post,index)=>{
    const before=previousPosts.get(post.id);
    const placement = normalizeScopePlacement(post,before,catalog,allocated);
    try { validateExplanatoryNotes(placement); }
    catch (error) { throw new ScopeValidationError(error instanceof Error ? error.message : "Notes explicatives invalides."); }
    let withSeo:SocialPost;
    try { withSeo=applyArticleSeo(placement,before,allocated,post.seo); }
    catch(error) { if(error instanceof ArticleSeoError)throw new ScopeValidationError(error.message); throw error; }
    allocated[index] = withSeo;
    return trackEnglishReviews(before,withSeo);
  });
  validatePinChanges(current?.value.data.socialPosts ?? [], updated);
  data={...data,...(scopeCatalog ? {scopeCatalog:catalog} : {}),socialPosts:updated};
  if(current)await writeJsonBlob("editorial-backup-manual-"+current.value.revision,current.value);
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
