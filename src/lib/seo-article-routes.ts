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

type Mode = "auto" | "provisional" | "manual";
export type ArticleSeo = {modeEn?:Mode;modeFr?:Mode;modePl?:Mode;slugPl?:string;titlePl?:string;descriptionPl?:string;slugEn?:string;slugFr?:string;titleEn?:string;titleFr?:string;descriptionEn?:string;descriptionFr?:string;aliases?:string[]};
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
const field=(v:SeoPost["title"]|undefined,l:"en"|"fr"|"pl")=>typeof v==="string"?(l==="pl"?"":v):v?.[l]??"";
export function suggestedArticleSlug(post:Pick<SeoPost,"title"|"subtitle"|"category">,locale:"en"|"fr"|"pl"){
  if(locale==="pl")return seoSlug([field(post.title,locale),field(post.subtitle,locale)].join(" "));
  const other=locale==="en"?"fr":"en";
  return seoSlug([field(post.title,locale)||field(post.title,other),post.category==="Livre"?field(post.subtitle,locale)||field(post.subtitle,other):""].filter(Boolean).join(" "));
}
export function normalizeArticleSeo(value:unknown):ArticleSeo|undefined{
  if(!value||typeof value!=="object"||Array.isArray(value))return;
  const raw=value as Record<string,unknown>,out:ArticleSeo={};
  for(const key of ["slugPl","titlePl","descriptionPl","slugEn","slugFr","titleEn","titleFr","descriptionEn","descriptionFr"] as const){
    const v=raw[key];if(typeof v==="string")out[key]=key.startsWith("slug")?v.trim().slice(0,90):plain(v).slice(0,key.startsWith("title")?120:320);
  }
  for(const key of ["modeEn","modeFr","modePl"] as const){
    const mode=raw[key];
    if(mode==="auto"||mode==="manual"||mode==="provisional")out[key]=mode;
  }
  if(Array.isArray(raw.aliases))out.aliases=[...new Set(raw.aliases.filter(validSlug))];
  return Object.keys(out).length?out:undefined;
}
export function articleRoutes(posts:readonly SeoPost[]=[]):ArticleRoutes{
  const result:ArticleRoutes={...legacyArticleRoutes};
  for(const p of posts){
    const base=legacyArticleRoutes[p.id],seo=p.seo;
    if(!seo||!validSlug(seo.slugEn)||!validSlug(seo.slugFr))continue;
    // Two known fallback records predate the introduction of explicit modes.
    const duplicate=p.id==="e26e805d-ff72-4f82-a684-43da8a7f6df7"||p.id==="a06e5c7f-4234-4dcf-9e45-19e1f06b39a2";
    const en=duplicate && base && !seo.modeEn && seo.slugEn===base.fr ? base.en : seo.slugEn;
    const pl=base?.pl && validSlug(seo.slugPl)?seo.slugPl:base?.pl;
    const aliases=[...new Set([seo.slugEn,...(base?[base.en,base.fr,base.pl,...base.aliases??[]]:[]),...(seo.aliases??[])])].filter(validSlug).filter(s=>s!==en&&s!==seo.slugFr&&s!==pl);
    result[p.id]={section:sectionFor(p),en,fr:seo.slugFr,...(pl?{pl}:{}),...(aliases.length?{aliases}:{})};
  }
  return result;
}
export function articleId(section:"notes"|"air"|"scope",key:string,posts:readonly SeoPost[]){
  return lookup(sectionOfPath(section),key,articleRoutes(posts))?.id??key;
}
/** Slugs are allocated inside the existing publication CAS. Explicit edits retain prior aliases. */
export function applyArticleSeo<T extends SeoPost>(post:T,before:SeoPost|null|undefined,all:readonly SeoPost[],patch?:ArticleSeo):T{
  const old=normalizeArticleSeo(before?.seo),oldRoute=articleRoutes(before?[before]:[])[post.id],requested=normalizeArticleSeo(patch);
  // The only remaining French-only article at migration (revision 621).
  // Do not infer this from identical slugs alone: proper names can legitimately match.
  if(post.id==="a8f4c630-3d91-4bc7-9e2f-202612270001" && old && !old.modeEn &&
    old.slugEn==="le-sel-entre-protection-equilibre-et-sterilite" && old.slugFr===old.slugEn)
    old.modeEn="provisional";
  const firstPublication=post.visible!==false&&(!before||before.visible===false);
  if(!requested&&!firstPublication&&!old)return post;
  const merged:ArticleSeo={...old,...requested};delete merged.aliases;
  const used=articleRoutes(all.filter(p=>p.id!==post.id));
  const taken=new Set<string>([...reserved,...all.filter(p=>p.id!==post.id).map(p=>p.id)]);
  for(const [id,r] of Object.entries(used))if(id!==post.id&&r.section===sectionFor(post))for(const s of [r.en,r.fr,r.pl,...(r.aliases??[])])if(s)taken.add(s);
  // Reserve partial custom draft addresses too.
  for(const p of all)if(p.id!==post.id&&sectionFor(p)===sectionFor(post))for(const s of [p.seo?.slugEn,p.seo?.slugFr,p.seo?.slugPl,...p.seo?.aliases??[]])if(s)taken.add(s);
  for(const suffix of ["En","Fr","Pl"] as const){
    const locale = suffix==="En"?"en":suffix==="Fr"?"fr":"pl";
    const key = `slug${suffix}` as const, mode = `mode${suffix}` as const;
    const previous=oldRoute?.[locale]||old?.[key];
    const input=requested?.[key];
    const native=typeof post.title==="string"?locale==="fr":!!post.title?.[locale]?.trim();
    const complete=native && (post.category!=="Livre" ||
      !!(typeof post.subtitle==="string"?locale==="fr"&&post.subtitle.trim():post.subtitle?.[locale]?.trim()));
    if(locale==="pl" && (post.category!=="Livre" || post.universe==="air" || (!complete&&!previous&&!input)))continue;
    if(input && input!==old?.[key]){
      if(!validSlug(input)||taken.has(input))throw new ArticleSeoError("Adresse SEO invalide, réservée ou déjà utilisée : "+input);
      merged[key]=input;
      merged[mode]="manual";
      continue;
    }
    const translated=old?.[mode]==="provisional" && complete;
    if(previous && input!=="" && !translated){
      merged[key]=previous;
      merged[mode]=old?.[mode]??(legacyArticleRoutes[post.id]?.[locale]===previous||previous!==old?.[key]?"auto":"manual");
      continue;
    }
    if(post.visible===false && !previous)continue;
    const root=suggestedArticleSlug(post,locale);
    let candidate=root,index=2;
    while(!validSlug(candidate)||taken.has(candidate))candidate=root+"-"+index++;
    merged[key]=candidate;
    merged[mode]=complete?"auto":"provisional";
  }
  const history=[...old?.aliases??[],old?.slugEn,old?.slugFr,old?.slugPl,oldRoute?.en,oldRoute?.fr,oldRoute?.pl,...oldRoute?.aliases??[]];
  const aliases=[...new Set(history.filter(validSlug))].filter(s=>![merged.slugEn,merged.slugFr,merged.slugPl].includes(s));
  if(aliases.length)merged.aliases=aliases;
  return Object.keys(merged).length?{...post,seo:merged}:post;
}
