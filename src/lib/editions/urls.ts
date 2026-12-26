import { internalArticlePath, publicArticlePath, polishArticlePath, polishInternalId, legacyArticleRoutes, type ArticleRoutes } from "@/lib/seo-article-routes";
import { canonicalSiteLanguage } from "@/lib/site-translation";
export const SITE_ORIGIN = "https://patrickroziel.com";
export type NativeLocale = "en" | "fr";
export const publicPage = /^\/(?:$|(?:notes|air|scope|work|lights|projets|portfolio|medias|g|devis|plan-du-site)(?:\/|$))/;
export function unprefix(path: string, routes: ArticleRoutes = legacyArticleRoutes) {
  const polish = path.match(/^\/pl\/notes\/([\w-]+)\/?$/);
  if (polish) return "/notes/" + polishInternalId(polish[1], routes);
  return internalArticlePath((path.replace(/^\/(?:fr|en)(?=\/|$)/, "") || "/").replace(/^\/scope(?=\/|$)/, "/air"), routes);
}
/** Keep the historical storage/routing key private; expose the Scope brand. */
export function publicPath(path: string) {
  return path.replace(/^(\/(?:fr|en))?\/air(?=\/|$)/, "$1/scope");
}
export function languageUrl(href: string, language: string, routes: ArticleRoutes = legacyArticleRoutes) {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const url = new URL(href,SITE_ORIGIN);
  const path = unprefix(url.pathname, routes);
  if (!publicPage.test(path) || path.includes("card-preview")) return href;
  const lang = canonicalSiteLanguage(language);
  const destination = publicPath(publicArticlePath(path, lang === "fr" ? "fr" : "en", routes));
  url.pathname = lang === "fr" ? (destination === "/" ? "/fr" : "/fr" + destination) : destination;
  url.searchParams.delete("lang");
  url.searchParams.delete("share");
  url.searchParams.delete("card");
  if (lang === "pl" && path.startsWith("/notes/") && routes[path.slice(7)]?.pl) url.pathname = polishArticlePath(path.slice(7), routes);
  else if (lang && lang !== "fr" && lang !== "en-US") url.searchParams.set("lang",lang);
  return url.pathname + url.search + url.hash;
}
export function languageOfUrl(path: string, query?: string | null) {
  return canonicalSiteLanguage(query) || (/^\/fr(?:\/|$)/.test(path) ? "fr" : "en-US");
}
