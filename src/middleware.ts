import { NextResponse, type NextRequest } from "next/server";
import { shareLanguageFromParam } from "@/lib/site-translation";
import { gateTranslateRequest, type TranslateBucket } from "@/lib/translate-guard";

const PREVIEW_BOT = /twitterbot|facebookexternalhit|facebot|linkedinbot|slackbot|telegrambot|whatsapp|discordbot|pinterest|embedly|iframely|redditbot/i;
const translateSlots = new Map<string, TranslateBucket>();

function translateClientIp(request: NextRequest) {
  const vercel = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const real = request.headers.get("x-real-ip")?.trim();
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return vercel || real || forwarded || "unknown";
}

export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === "/api/translate") {
    const decision = gateTranslateRequest({
      method: request.method,
      contentType: request.headers.get("content-type"),
      contentLength: request.headers.get("content-length"),
      userAgent: request.headers.get("user-agent"),
      ip: translateClientIp(request),
    }, translateSlots, Date.now());
    if (decision.action === "reject") {
      return NextResponse.json(
        { error: decision.error, ...(decision.budget ? { budget: decision.budget } : {}) },
        {
          status: decision.status,
          headers: {
            "Cache-Control": "private, no-store",
            ...(decision.retryAfter ? { "Retry-After": String(decision.retryAfter) } : {}),
          },
        },
      );
    }
    return NextResponse.next();
  }

  const lang = shareLanguageFromParam(request.nextUrl.searchParams.get("lang"));
  if (!lang || !PREVIEW_BOT.test(request.headers.get("user-agent") || "")) return NextResponse.next();
  const match = request.nextUrl.pathname.match(/^\/(notes|air)\/([^/]+)$/);
  if (!match) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/api/share-preview";
  url.search = "";
  url.searchParams.set("kind", match[1]);
  url.searchParams.set("id", decodeURIComponent(match[2]));
  url.searchParams.set("lang", lang);
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/notes/:id", "/air/:id", "/api/translate"],
};
