import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export function GET() {
  return NextResponse.json({ storageFormat: "pr-aes256gcm-v1", conditionalWrites: true, editorialEnabled: process.env.EDITORIAL_MCP_ENABLED === "true" }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
