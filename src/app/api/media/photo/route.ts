import { NextRequest, NextResponse } from "next/server";
import { stagingImagePath } from "@/lib/display-image";

export const runtime = "nodejs";

export function GET(req: NextRequest) {
  const src = req.nextUrl.searchParams.get("src") || "";
  const width = Number(req.nextUrl.searchParams.get("w") || "1080");
  const path = stagingImagePath(src, Number.isFinite(width) ? width : 1080);
  if (!path) return new NextResponse("Image non préparée", { status: 404, headers: { "Cache-Control": "no-store" } });
  // Relative Location preserves the protected preview hostname.
  return new NextResponse(null, { status: 307, headers: { Location: path, "Cache-Control": "private, no-store" } });
}
