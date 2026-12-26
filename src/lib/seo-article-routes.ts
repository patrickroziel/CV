import initial from "./seo-article-routes.json";

export type ArticleSlugs = { en: string; fr: string; pl?: string };
export type ArticleRoute = ArticleSlugs & { section: "notes" | "scope"; aliases?: string[] };
export type ArticleRoutes = Record<string, ArticleRoute>;
export const legacyArticleRoutes: ArticleRoutes = initial as ArticleRoutes;

const sectionOfPath = (section: string) => section === "air" || section === "scope" ? "scope" : "notes";
const internalSection = (section: string) => section === "scope" ? "air" : "notes";
function match(path: string) { return path.match(/^\/(notes|air|scope)\/([a-zA-Z0-9_-]+)\/?$/); }
function lookup(section: string, key: string, routes: ArticleRoutes) {
  const route = routes[key];
  if (route && route.section === section) return { id: key, route };
  for (const [id, entry] of Object.entries(routes)) {
    if (entry.section === section && [entry.en, entry.fr, entry.pl, ...(entry.aliases??[])].includes(key)) return { id, route: entry };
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

export type ArticleSeo = {slugEn?:string;slugFr?:string;titleEn?:string;titleFr?:string;descriptionEn?:string;descriptionFr?:string;aliases?:string[]};
type SeoPost=Pick<import("./types").SocialPost,"id"|"universe"|"title"|"subtitle"|"category"|"visible"|"seo">;
export class ArticleSeoError extends Error {}
const reserved=new Set(["card-preview","opengraph-image","twitter-image","experiences","power-influence","films","series","music-videos","collections","works","api"]);
const validSlug=(s:unknown):s is string=>typeof s==="string"&&s.length<=90&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)&&!reserved.has(s);
const sectionFor=(p:SeoPost)=>p.universe==="air"?"scope":"notes";
const plain=(s:string)=>s.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
export function seoSlug(value:string){
  const clean=plain(value).replace(/[’'‘]/g,"").replace(/ł/gi,"l").replace(/œ/gi,"oe").replace(/æ/gi,"ae").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
  const part=clean.slice(0,78);
  return (clean.length>78&&part.includes("-")?part.slice(0,part.lastIndexOf("-")):part).replace(/-+$/,"")||"article";
}
const field=(v:SeoPost["title"]|undefined,l:"en"|"fr")=>typeof v==="string"?v:v?.[l]??"";
export function suggestedArticleSlug(post:Pick<SeoPost,"title"|"subtitle"|"category">,locale:"en"|"fr"){
  const other=locale==="en"?"fr":"en";
  return seoSlug([field(post.title,locale)||field(post.title,other),post.category==="Livre"?field(post.subtitle,locale)||field(post.subtitle,other):""].filter(Boolean).join(" "));
}
export function normalizeArticleSeo(value:unknown):ArticleSeo|undefined{
  if(!value||typeof value!=="object"||Array.isArray(value))return;
  const raw=value as Record<string,unknown>,out:ArticleSeo={};
  for(const key of ["slugEn","slugFr","titleEn","titleFr","descriptionEn","descriptionFr"] as const){
    const v=raw[key];if(typeof v==="string")out[key]=key.startsWith("slug")?v.trim().slice(0,90):plain(v).slice(0,key.startsWith("title")?120:320);
  }
  if(Array.isArray(raw.aliases))out.aliases=[...new Set(raw.aliases.filter(validSlug))];
  return Object.keys(out).length?out:undefined;
}
export function articleRoutes(posts:readonly SeoPost[]=[]):ArticleRoutes{
  const result:ArticleRoutes={...legacyArticleRoutes};
  for(const p of posts){
    const base=legacyArticleRoutes[p.id],seo=p.seo;
    if(!seo||!validSlug(seo.slugEn)||!validSlug(seo.slugFr))continue;
    const aliases=[...new Set([...(base?[base.en,base.fr]:[]),...(seo.aliases??[])])].filter(validSlug).filter(s=>s!==seo.slugEn&&s!==seo.slugFr);
    result[p.id]={section:sectionFor(p),en:seo.slugEn,fr:seo.slugFr,...(base?.pl?{pl:base.pl}:{}),...(aliases.length?{aliases}:{})};
  }
  return result;
}
export function articleId(section:"notes"|"air"|"scope",key:string,posts:readonly SeoPost[]){
  return lookup(sectionOfPath(section),key,articleRoutes(posts))?.id??key;
}
/** Slugs are allocated inside the existing publication CAS. Explicit edits retain prior aliases. */
export function applyArticleSeo<T extends SeoPost>(post:T,before:SeoPost|null|undefined,all:readonly SeoPost[],patch?:ArticleSeo):T{
  const old=normalizeArticleSeo(before?.seo),oldRoute=articleRoutes(before?[before]:[])[post.id],requested=normalizeArticleSeo(patch);
  const firstPublication=post.visible!==false&&(!before||before.visible===false);
  if(!requested&&!firstPublication)return old?{...post,seo:old}:post;
  const merged:ArticleSeo={...old,...requested};delete merged.aliases;
  const used=articleRoutes(all.filter(p=>p.id!==post.id));
  const taken=new Set<string>([...reserved,...all.filter(p=>p.id!==post.id).map(p=>p.id)]);
  for(const [id,r] of Object.entries(used))if(id!==post.id&&r.section===sectionFor(post))for(const s of [r.en,r.fr,r.pl,...(r.aliases??[])])if(s)taken.add(s);
  // Reserve partial custom draft addresses too.
  for(const p of all)if(p.id!==post.id&&sectionFor(p)===sectionFor(post))for(const s of [p.seo?.slugEn,p.seo?.slugFr])if(s)taken.add(s);
  function choose(key:"slugEn"|"slugFr",locale:"en"|"fr"){
    const manual=requested?.[key]?.trim(),previous=oldRoute?.[locale]||old?.[key];
    if(manual){
      if(!validSlug(manual))throw new ArticleSeoError("Le slug doit contenir seulement des lettres minuscules, chiffres et tirets, sans adresse réservée.");
      if(taken.has(manual))throw new ArticleSeoError("Cette adresse SEO est déjà utilisée : "+manual);
      return manual;
    }
    if(previous&&validSlug(previous))return previous;
    if(post.visible===false)return;
    const root=suggestedArticleSlug(post,locale);let candidate=root,index=2;
    while(!validSlug(candidate)||taken.has(candidate))candidate=root+"-"+index++;
    return candidate;
  }
  const en=choose("slugEn","en"),fr=choose("slugFr","fr");
  if(en)merged.slugEn=en;else delete merged.slugEn;
  if(fr)merged.slugFr=fr;else delete merged.slugFr;
  const aliases=[...new Set([...(old?.aliases??[]),...(oldRoute?[oldRoute.en,oldRoute.fr,...(oldRoute.aliases??[])]:[])])].filter(validSlug).filter(s=>s!==en&&s!==fr);
  if(aliases.length)merged.aliases=aliases;
  return Object.keys(merged).length?{...post,seo:merged}:post;
}
