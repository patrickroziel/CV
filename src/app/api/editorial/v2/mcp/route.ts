import { createEditorialRoute } from "@/lib/server/editorial/mcp-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const route = createEditorialRoute("/api/editorial/v2/mcp");
export const POST = route.POST;
export const GET = route.GET;
export const DELETE = route.DELETE;
