import { internalArticlePath, publicArticlePath, polishArticlePath, polishInternalId, legacyArticleRoutes, type ArticleRoutes } from "@/lib/seo-article-routes";
import { canonicalSiteLanguage } from "@/lib/site-translation";
export const SITE_ORIGIN = "https://patrickroziel.com";
export type NativeLocale = "en" | "fr";
export const publicPage = /^\/(?:$|(?:notes|air|scope|work|lights|projets|portfolio|medias|g|devis|plan-du-site)(?:\/|$))/;
export function unprefix(path: string, routes: ArticleRoutes = legacyArticleRoutes) {
  const polish = path.match(/^\/pl\/notes\/([\w-]+)\/?$/);
  if (polish) return "/notes/" + polishInternalId(polish[1], routes);
  const internal=internalArticlePath((path.replace(/^\/(?:fr|en)(?=\/|$)/, "") || "/").replace(/^\/scope(?=\/|$)/, "/air"), routes);
  return originals.get(internal)??internal;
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
  const locale=lang==="fr"?"fr":"en";
  const destination = publicPath(pageNames[path]?.[locale]??publicArticlePath(path,locale,routes));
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


// These are the approved public names of existing portfolio and catalog pages.
// Internal page parameters stay unchanged, even after an editorial title edit.
const pageNames:Record<string,{en:string;fr:string}>={
  "/projets":{en:"/work/projects",fr:"/work/projets"},
  "/projets/proj-showreel":{en:"/work/projects/showreel-2024",fr:"/work/projets/showreel-2024"},
  "/projets/proj-motion":{en:"/work/projects/motion-brand-package",fr:"/work/projets/motion-brand-package"},
  "/projets/proj-social":{en:"/work/projects/influencer-social-cuts",fr:"/work/projets/social-cuts-influenceurs"},
  "/projets/proj-corporate":{en:"/work/projects/corporate-capture-interviews",fr:"/work/projets/captation-interview-corporate"},
  "/air/collections/france-desillusion":{en:"/air/collections/france-the-land-of-disillusionment",fr:"/air/collections/la-france-pays-de-la-desillusion"},
  "/air/collections/discours-influence":{en:"/air/collections/discourse-influence-how-opinions-are-shaped",fr:"/air/collections/discours-influence-la-fabrique-de-lopinion"},
  "/air/collections/servant":{en:"/air/collections/servant-anatomy-of-a-family",fr:"/air/collections/servant-anatomie-dune-famille"},
  "/plan-du-site":{en:"/sitemap",fr:"/plan-du-site"}
};
const originals=new Map(Object.entries(pageNames).flatMap(([key,names])=>Object.values(names).map(path=>[path,key] as const)));
export function namedPage(path:string){return Object.hasOwn(pageNames,path);}
