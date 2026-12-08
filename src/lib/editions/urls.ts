import { canonicalSiteLanguage } from "@/lib/site-translation";
export const SITE_ORIGIN = "https://patrickroziel.com";
export type NativeLocale = "en" | "fr";
export const publicPage = /^\/(?:$|(?:notes|air|work|lights|projets|portfolio|medias|g|devis|plan-du-site)(?:\/|$))/;
export function unprefix(path: string) {
  return path.replace(/^\/(?:fr|en)(?=\/|$)/, "") || "/";
}
export function languageUrl(href: string, language: string) {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const url = new URL(href,SITE_ORIGIN);
  const path = unprefix(url.pathname);
  if (!publicPage.test(path) || path.includes("card-preview")) return href;
  const lang = canonicalSiteLanguage(language);
  url.pathname = lang === "fr" ? (path === "/" ? "/fr" : "/fr" + path) : path;
  url.searchParams.delete("lang");
  url.searchParams.delete("share");
  url.searchParams.delete("card");
  if (lang && lang !== "fr" && lang !== "en-US") url.searchParams.set("lang",lang);
  return url.pathname + url.search + url.hash;
}
export function languageOfUrl(path: string, query?: string | null) {
  return canonicalSiteLanguage(query) || (/^\/fr(?:\/|$)/.test(path) ? "fr" : "en-US");
}
