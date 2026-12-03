import { NextResponse } from "next/server";
import { protectedResourceMetadata } from "@/lib/server/editorial/oauth";
import { assertEnabled, editorialResource } from "@/lib/server/editorial/config";
import { errorResponse, privateHeaders } from "@/lib/server/editorial/http";

export const dynamic = "force-dynamic";

export function GET() {
  try {
    assertEnabled();
    return NextResponse.json(protectedResourceMetadata(editorialResource("/api/editorial/v2/mcp")), { headers: privateHeaders });
  } catch (e) { return errorResponse(e); }
}
