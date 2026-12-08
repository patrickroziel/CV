import { NextResponse } from "next/server";
import { publicPortfolio, readPublicPortfolio } from "@/lib/server/portfolio-db";

export const runtime = "nodejs";
export const revalidate = 300;

const cacheHeaders = {
  "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400",
};

export async function GET() {
  try {
    const result = await readPublicPortfolio();
    if (!result.data) throw new Error("Missing portfolio");
    return NextResponse.json({ data: publicPortfolio(result.data) }, {
      headers: cacheHeaders,
    });
  } catch {
    return NextResponse.json({ error: "Portfolio temporarily unavailable." }, {
      status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" },
    });
  }
}
