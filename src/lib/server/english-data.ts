import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createDecipheriv, createHash } from "node:crypto";
import englishPack from "@/i18n/english-pack.json";
import initial from "@/i18n/published-english.json";
import { englishPortfolio, type EnglishPost } from "@/lib/editions/content";
import { textKey, type Dictionary } from "@/lib/editions/text";
import { getL } from "@/lib/i18n-content";
import { firstPostLines } from "@/lib/post-excerpt";
import { DEFAULT_PORTFOLIO } from "@/lib/defaults";
import { readPublicPortfolio } from "./portfolio-db";
import { readJsonBlob } from "./json-blob";
import type { NativeLocale } from "@/lib/editions/urls";
import type { PortfolioData } from "@/lib/types";

export const ENGLISH_STORE = "editorial-english-text-v1";
export const knownText = new Map<string,string>();
const pack: Dictionary = englishPack;
const seed: Dictionary = initial;
export function lookupEnglish(source: string, saved: Dictionary) {
  if (Object.hasOwn(saved, textKey(source))) return saved[textKey(source)];
  const cached = knownText.get(source);
  if (cached) return cached;
  const encoded = seed[textKey(source)];
  if (encoded) {
    // Translation memory for previously public material is readable only with its exact source.
    const bytes = Buffer.from(encoded,"base64");
    const key = createHash("sha256").update("patrickroziel-en-v1\0" + source).digest();
    const decipher = createDecipheriv("aes-256-gcm",key,bytes.subarray(0,12));
    decipher.setAuthTag(bytes.subarray(12,28));
    const text = Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString();
    knownText.set(source,text);
    return text;
  }
  return Object.hasOwn(pack,source) ? pack[source] : undefined;
}
export const readEnglishMemory = unstable_cache(async () => process.env.VERCEL_ENV==="preview" && !process.env.R2_STORE_PREFIX?.startsWith("patrick-roziel/sandbox/") ? {} : (await readJsonBlob<Dictionary>(ENGLISH_STORE)) ?? {}, ["english-memory-v1"], { tags:["english-edition"], revalidate:300 });
export const editionBundle = cache(async (locale: NativeLocale) => {
  const data = (await readPublicPortfolio()).data || DEFAULT_PORTFOLIO;
  if (locale === "fr") return {data,pending:false};
  const saved = await readEnglishMemory().catch(() => ({}));
  let pending = false;
  const translated = englishPortfolio(data, source => {
    const value = lookupEnglish(source,saved);
    if (!value) pending = true;
    return value;
  });
  return {data:translated,pending};
});
export async function editionData(locale:NativeLocale) {
  return (await editionBundle(locale)).data;
}
export function navigationData(data: PortfolioData): PortfolioData {
  // The reader receives its whole article separately. Keep the shared shell light.
  return { ...data, socialPosts: data.socialPosts.map((post: EnglishPost) => ({
    ...post, explanatoryNotes: undefined, englishSources: undefined, description: firstPostLines(getL(post.description)).join(" "),
    inlineMedia: post.inlineMedia?.map(m => m.type === "text" ? { ...m, body: "" } : m),
  })) };
}
