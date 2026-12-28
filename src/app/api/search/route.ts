import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { editionData } from "@/lib/server/english-data";
import { publicPortfolio } from "@/lib/server/portfolio-db";
import { readDurableTranslations } from "@/lib/server/translate-budget";
import { canonicalSiteLanguage } from "@/lib/site-translation";
import { applyCachedSearchTranslations, buildPublicSearchIndex, rankSearch, searchUniverses, type SearchFilter } from "@/lib/search";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };
const cachedTranslations = unstable_cache(async (language: string, texts: string[]) =>
  [...(await readDurableTranslations(language, texts)).entries()],
  ["search-public-translations-v1"], { tags: ["portfolio-public", "english-edition"], revalidate: 300 });

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") || "").trim();
  const filter = params.get("universe") || "all";
  const language = canonicalSiteLanguage(params.get("lang")) || "en-US";
  if (q.length > 200 || (filter !== "all" && !searchUniverses.some(value => value === filter))) {
    return NextResponse.json({ error: "invalid_search" }, { status: 400, headers });
  }
  if (q.length < 2) return NextResponse.json({ results: [] }, { headers });
  try {
    const locale = language === "fr" ? "fr" : "en";
    // Never use the administrative snapshot or the user's session.
    const data = publicPortfolio(await editionData(locale));
    let index = buildPublicSearchIndex(data, locale);
    if(process.env.MODULAR_RENDER==="sandbox-v2" && process.env.VERCEL_ENV==="preview" && request.headers.get("x-shadow-index")==="1"){
      return NextResponse.json(index,{headers});
    }
    const partial = language !== "fr" && language !== "en-US";
    if (partial) {
      // Only look up cached translations of public fields. No translation API calls or writes.
      const texts = [...new Set(index.flatMap(entry => entry.fields.map(field => field.text)))].filter(text => text.length <= 5000).slice(0, 3000);
      const translations = await cachedTranslations(language, texts);
      index = applyCachedSearchTranslations(index, new Map(translations));
    }
    return NextResponse.json({ results: rankSearch(index, q, filter as SearchFilter), partial }, { headers });
  } catch {
    return NextResponse.json({ error: "search_unavailable" }, { status: 503, headers });
  }
}
