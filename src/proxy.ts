import { NextResponse, type NextRequest } from "next/server";
import { canonicalSiteLanguage } from "@/lib/site-translation";
import { languageOfUrl, languageUrl, publicPage, unprefix } from "@/lib/editions/urls";
import { gateTranslateRequest, type TranslateBucket } from "@/lib/translate-guard";

const translateSlots = new Map<string, TranslateBucket>();

function translateClientIp(request: NextRequest) {
  const vercel = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const real = request.headers.get("x-real-ip")?.trim();
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return vercel || real || forwarded || "unknown";
}

export function proxy(request: NextRequest) {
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

  const current = request.nextUrl;
  const path = unprefix(current.pathname);
  if (!publicPage.test(path)) return NextResponse.next();
  const query = canonicalSiteLanguage(current.searchParams.get("lang"));
  const language = languageOfUrl(current.pathname, query);
  const target = current.clone();
  if (query === "fr" || query === "en-US" || /^\/en(?:\/|$)/.test(current.pathname)) {
    const next = new URL(languageUrl(path + current.search, language), current.origin);
    return NextResponse.redirect(next, 308);
  }
  if (path === "/portfolio" || path === "/medias") {
    const next = new URL(languageUrl((path === "/portfolio" ? "/work" : "/notes") + current.search, language), current.origin);
    return NextResponse.redirect(next, 308);
  }
  const headers = new Headers(request.headers);
  headers.set("x-pr-path", path);
  headers.set("x-pr-language", language);
  target.pathname = path;
  const options = { request: { headers } };
  const response = current.pathname === path ? NextResponse.next(options) : NextResponse.rewrite(target, options);
  response.headers.set("Content-Language", language === "en-US" ? "en" : language);
  return response;
}
export const config = {
  matcher: ["/", "/fr/:path*", "/en/:path*", "/work/:path*", "/notes/:path*", "/air/:path*", "/lights/:path*", "/projets/:path*", "/g/:path*", "/medias/:path*", "/devis/:path*", "/portfolio", "/plan-du-site", "/api/translate"],
};
