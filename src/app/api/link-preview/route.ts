import { NextRequest, NextResponse } from "next/server";
import { safeHref } from "@/lib/safe-href";
import { resolveLinkPreview } from "@/lib/server/link-preview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const href = safeHref(request.nextUrl.searchParams.get("url") ?? "");
  if (!href || !/^https?:\/\//i.test(href)) {
    return NextResponse.json({ error: "Adresse invalide" }, { status: 400 });
  }
  try {
    const result = await resolveLinkPreview(href);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    const { ghost, ...preview } = result.preview;
    return NextResponse.json(preview, {
      headers: { "Cache-Control": ghost ? "public, s-maxage=300, stale-while-revalidate=3600" : "public, s-maxage=86400, stale-while-revalidate=604800" },
    });
  } catch {
    return NextResponse.json({ error: "Aperçu indisponible" }, { status: 422 });
  }
}