import { NextResponse } from "next/server";
import { readPublicPortfolio } from "@/lib/server/portfolio-db";

export const runtime = "nodejs";
export const revalidate = 3600;

const cacheHeaders = {
  "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400",
};

export async function GET() {
  // A configured R2 read failure must not become a successful, cacheable
  // response containing old data. ISR can retain its last good response.
  const result = await readPublicPortfolio();
  return NextResponse.json({ data: result.data }, { headers: cacheHeaders });
}
