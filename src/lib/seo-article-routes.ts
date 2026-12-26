import initial from "./seo-article-routes.json";

export type ArticleSlugs = { en: string; fr: string; pl?: string };
export type ArticleRoute = ArticleSlugs & { section: "notes" | "scope" };
export type ArticleRoutes = Record<string, ArticleRoute>;
export const legacyArticleRoutes: ArticleRoutes = initial as ArticleRoutes;

const sectionOfPath = (section: string) => section === "air" || section === "scope" ? "scope" : "notes";
const internalSection = (section: string) => section === "scope" ? "air" : "notes";
function match(path: string) { return path.match(/^\/(notes|air|scope)\/([a-zA-Z0-9_-]+)\/?$/); }
function lookup(section: string, key: string, routes: ArticleRoutes) {
  const route = routes[key];
  if (route && route.section === section) return { id: key, route };
  for (const [id, entry] of Object.entries(routes)) {
    if (entry.section === section && [entry.en, entry.fr, entry.pl].includes(key)) return { id, route: entry };
  }
  return undefined;
}
/** Internal paths always retain the original UUID, even for public SEO slugs. */
export function internalArticlePath(path: string, routes = legacyArticleRoutes) {
  const m = match(path);
  if (!m) return path;
  const section = sectionOfPath(m[1]), item = lookup(section, m[2], routes);
  return item ? "/" + internalSection(section) + "/" + item.id : path;
}
export function isMigratedArticle(path: string, routes = legacyArticleRoutes) {
  const m = match(path);
  return !!m && !!lookup(sectionOfPath(m[1]), m[2], routes);
}
/** Public paths use the language's fixed slug, not a mutable current title. */
export function publicArticlePath(path: string, locale: "en" | "fr", routes = legacyArticleRoutes) {
  const m = match(path);
  if (!m) return path;
  const section = sectionOfPath(m[1]), item = lookup(section, m[2], routes);
  return item ? "/" + section + "/" + item.route[locale] : path;
}
export function polishArticlePath(key: string, routes = legacyArticleRoutes) {
  const item = lookup("notes",key,routes);
  return "/pl/notes/" + (item?.route.pl || item?.id || key);
}
export function polishInternalId(key: string, routes = legacyArticleRoutes) {
  return lookup("notes",key,routes)?.id || key;
}
