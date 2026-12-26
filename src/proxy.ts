import { isMigratedArticle, polishArticlePath, polishInternalId } from "@/lib/seo-article-routes";
import { polishMemoirIds } from "@/lib/notes-label";
import { NextResponse, type NextRequest } from "next/server";
import { canonicalSiteLanguage } from "@/lib/site-translation";
import { languageOfUrl, languageUrl, publicPage, publicPath, unprefix } from "@/lib/editions/urls";
import { gateTranslateRequest, type TranslateBucket } from "@/lib/translate-guard";
import { scopeViewForPath } from "@/lib/scope";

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
  // Permanent legacy redirects preserve the query (including share card versions).
  const renamed = publicPath(current.pathname);
  if (renamed !== current.pathname && !current.pathname.includes("/card-preview")) {
    const next = current.clone();
    const path = unprefix(current.pathname);
    const lang = languageOfUrl(current.pathname, current.searchParams.get("lang"));
    next.pathname = isMigratedArticle(path) ? new URL(languageUrl(path,lang),current.origin).pathname : renamed;
    if (isMigratedArticle(path) && (lang === "fr" || lang === "en-US")) next.searchParams.delete("lang");
    return NextResponse.redirect(next, 308);
  }
  if (current.pathname.startsWith("/pl/notes/")) {
    const key = current.pathname.slice("/pl/notes/".length);
    const id = polishInternalId(key);
    const canonical = polishArticlePath(id);
    if (canonical !== current.pathname && polishMemoirIds.includes(id)) {
      const next = current.clone(); next.pathname = canonical;
      return NextResponse.redirect(next, 308);
    }
    const headers = new Headers(request.headers);
    const internal = current.clone(); internal.pathname = "/pl/notes/" + id;
    headers.set("x-pr-path", internal.pathname);
    headers.set("x-pr-language","fr");
    const result = internal.pathname === current.pathname ? NextResponse.next({request:{headers}}) : NextResponse.rewrite(internal,{request:{headers}});
    result.headers.set("Content-Language","pl");
    return result;
  }
  const path = unprefix(current.pathname);
  if (!publicPage.test(path)) return NextResponse.next();
  const query = canonicalSiteLanguage(current.searchParams.get("lang"));
  if (query === "pl" && polishMemoirIds.some(id => path === "/notes/"+id)) {
    const next = current.clone();
    next.pathname = polishArticlePath(path.slice("/notes/".length));
    next.searchParams.delete("lang");
    return NextResponse.redirect(next, 308);
  }
  const language = languageOfUrl(current.pathname, query);
  if (isMigratedArticle(path)) {
    const canonical = new URL(languageUrl(path,language),current.origin);
    if (canonical.pathname !== current.pathname) {
      const next = current.clone(); next.pathname = canonical.pathname;
      if (query === "fr" || query === "en-US") next.searchParams.delete("lang");
      return NextResponse.redirect(next, 308);
    }
  }
  if (query === "fr" || query === "en-US" || /^\/en(?:\/|$)/.test(current.pathname)) {
    const next = current.clone();
    next.pathname = new URL(languageUrl(path,language),current.origin).pathname;
    next.searchParams.delete("lang");
    return NextResponse.redirect(next, 308);
  }
  if (path === "/portfolio" || path === "/medias") {
    const next = new URL(languageUrl((path === "/portfolio" ? "/work" : "/notes") + current.search, language), current.origin);
    return NextResponse.redirect(next, 308);
  }
  if (query && query !== "fr" && query !== "en-US" && /twitterbot|facebookexternalhit|facebot|linkedinbot|slackbot|telegrambot|whatsapp|discordbot|pinterest|embedly|iframely|redditbot/i.test(request.headers.get("user-agent") || "")) {
    const article = path.match(/^\/(notes|air)\/([\w-]{1,128})$/);
    if (article && !scopeViewForPath(path)) {
      const preview = new URL("/api/share-preview",current.origin);
      preview.search = new URLSearchParams({kind:article[1],id:article[2],lang:query}).toString();
      return NextResponse.rewrite(preview);
    }
  }
  const headers = new Headers(request.headers);
  headers.set("x-pr-path", path);
  headers.set("x-pr-requested-path",current.pathname);
  headers.set("x-pr-language", language);
  headers.set("x-pr-share-variant",current.searchParams.get("card") || "");
  // Keep the existing route handlers and internal "air" data model, while
  // the browser and search engines see only the public /scope address.
  const internal = current.clone();
  internal.pathname = isMigratedArticle(path) ? (/^\/fr(?:\/|$)/.test(current.pathname) ? "/fr" : "") + path : current.pathname.replace(/^(\/(?:fr|en))?\/scope(?=\/|$)/, "$1/air");
  const response = internal.pathname !== current.pathname
    ? NextResponse.rewrite(internal,{request:{headers}})
    : NextResponse.next({request:{headers}});
  response.headers.set("Content-Language", language === "en-US" ? "en" : language);
  return response;
}
export const config = {
  matcher: ["/pl/notes/:id", "/", "/fr/:path*", "/en/:path*", "/work/:path*", "/notes/:path*", "/air/:path*", "/scope/:path*", "/lights/:path*", "/projets/:path*", "/g/:path*", "/medias/:path*", "/devis/:path*", "/portfolio", "/plan-du-site", "/api/translate"],
};
