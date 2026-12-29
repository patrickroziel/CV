import { storedSpanish } from "@/lib/stored-spanish";
import { notesLabel } from "@/lib/notes-label";
import { articleRoutes, type ArticleRoutes, polishArticlePath } from "@/lib/seo-article-routes";
import { approvedPolish } from "./memoir-pl";
import { getScopeCatalog, inScopeView, powerInfluenceDescription, scopeCopy, scopeRubricOf, scopeViewEntry, scopeViewForPath } from "@/lib/scope";
import "server-only";
import { cache } from "react";
import type { Metadata } from "next";
import { editionRequest } from "./edition-request";
import { editionData } from "./english-data";
import { getL } from "@/lib/i18n-content";
import { stripHtml } from "@/lib/sanitize-html";
import { firstPostLines } from "@/lib/post-excerpt";
import { getNoteSharePhoto, getPublicNote } from "./notes-sharing";
import { versionOf } from "./editorial/fingerprint";
import { textKey } from "@/lib/editions/text";
import { languageUrl, unprefix, SITE_ORIGIN, type NativeLocale } from "@/lib/editions/urls";
import { sectionCopy, type SectionKind } from "@/lib/editions/sections";
import { collectLightCards } from "@/lib/lights";
import { youtubeVideoId } from "@/lib/utils";
import type { EnglishPost } from "@/lib/editions/content";

export type Card = { kind:SectionKind; path:string; title:string; subtitle:string; description:string; label:string; photo?:string|null; version?:string; pending?:boolean; article?:boolean; seoTitle?:string; seoDescription?:string };
const categories: Record<string,string> = {"Réflexion humaine":"Human reflections", "Essais":"Essays","Musique":"Music","Spiritualité":"Spirituality","Symbolisme":"Symbolism","Livre":notesLabel("Livre","en-US"),"Parcours":"Experiences","Travail":"Work","Droits":"Rights","Fictions":"Fiction"};
const plain = (s:string) => stripHtml(s).replace(/\[\[NOTE:[a-zA-Z0-9_-]{8,80}\]\]/g, "").replace(/\s+/g," ").trim();
const excerpt = (s:string) => {const t=firstPostLines(s,4).join(" ");return t.length>225 ? t.slice(0,222).replace(/\s+\S*$/,"")+"…" : t;};
const staticKinds:Record<string,keyof typeof sectionCopy> = {"/":"home","/notes":"notes","/work":"work","/air":"air","/lights":"lights","/projets":"projects","/plan-du-site":"map"};
const lightCards = cache(async (locale:NativeLocale) => {
  const data = await editionData(locale);
  return collectLightCards({notes:data.lightNotes,posts:data.socialPosts,projects:data.projects,features:data.featureVideos,showreel:data.mainShowreel,titleOf:(v,f)=>v?plain(getL(v,locale)):f});
});
const editionIndex = cache(async (locale: NativeLocale) =>
  new Map((await editionData(locale)).socialPosts.map(post => [post.id, post]))
);
export const cardFor = cache(async (path:string,locale:NativeLocale):Promise<Card|null> => {
  path = unprefix(path,articleRoutes((await editionData(locale)).socialPosts));
  const section = staticKinds[path];
  if(section) {
    const [title,subtitle,description] = sectionCopy[section][locale];
    return {kind:section,path,title,subtitle,description,label:section==="work"?"Work":section==="home"?"Patrick Roziel":"Patrick Roziel"};
  }
  const scopeView=scopeViewForPath(path);
  if(scopeView){
    const entry=scopeViewEntry(scopeView,getScopeCatalog((await editionData(locale)).scopeCatalog));
    if(!entry)return null;
    return {kind:"air",path,title:plain(getL(entry.title,locale)),subtitle:plain(getL("subtitle" in entry?entry.subtitle:undefined,locale)),description:plain(getL("description" in entry?entry.description:undefined,locale)) || plain(getL("subtitle" in entry?entry.subtitle:undefined,locale)) || ("rubric" in scopeView && scopeView.rubric==="power-influence"?powerInfluenceDescription[locale]:"rubric" in scopeView && scopeView.rubric==="music-videos"?scopeCopy[locale].musicDescription:scopeCopy[locale].description[0]),label:"Scope",photo:"coverUrl" in entry?entry.coverUrl:undefined};
  }
  const route=path.match(/^\/(notes|air|g|lights|projets|devis)\/([\w-]{1,180})$/);
  if(!route)return null;
  const [,kind,id]=route;
  const data=await editionData(locale);
  if(kind==="notes" || kind==="air"){
    const post:EnglishPost|undefined=(await editionIndex(locale)).get(id);
    const original=await getPublicNote(id);
    if(!post || !original || (post.universe==="air") !== (kind==="air"))return null;
    const pending=locale==="en" && post.editionState==="pending" && !post.nativeEnglish;
    const title=plain(getL(post.title,locale)) || "Patrick Roziel";
    const subtitle=(kind==="air"?plain(getL(post.articleSubtitle,locale)):"") || plain(getL(post.subtitle,locale));
    const description=subtitle || excerpt(getL(post.description,locale)) || (locale==="en"?"A publication by Patrick Roziel.":"Une publication de Patrick Roziel.");
    const cat=post.category || "Notes";
    const cardKind=cat==="Livre"?"book":kind==="air"?"air":post.fileKind==="pdf"?"document":post.featuredEmbed?.type==="video"||post.featuredEmbed?.type==="youtube"?"video":post.fileKind==="image"?"image":"notes";
    return {kind:cardKind,path,title,subtitle,description,label:original.id==="e26e805d-ff72-4f82-a684-43da8a7f6df7" ? (locale==="en"?"Shaped":"Modelé") : kind==="air"?"Scope"+(scopeRubricOf(post)?" / "+scopeCopy[locale][scopeRubricOf(post)!]:"")+(post.episode?"  /  "+(locale==="en"?"Episode ":"Épisode ")+post.episode.replace(/^épisode\s*/i,""):""):(locale==="en"?categories[cat]||cat:cat==="Livre"?notesLabel("Livre","fr"):cat),photo:getNoteSharePhoto(original),version:versionOf(original),pending,article:true,...(original.seo?{seoTitle:plain(locale==="en"?original.seo.titleEn??"":original.seo.titleFr??"")||undefined,seoDescription:original.contentHidden?undefined:plain(locale==="en"?original.seo.descriptionEn??"":original.seo.descriptionFr??"")||undefined}:{})};
  }
  if(kind==="g"){
    const page=data.ghostPages?.find(p=>p.slug===id && p.visible);
    return page?{kind:"ghost",path,title:page.title,subtitle:"",description:excerpt(getL(page.body,locale)),label:"Patrick Roziel",article:true}:null;
  }
  if(kind==="projets"){
    const p=data.projects.find(p=>p.id===id);
    if(!p)return null;
    const yt=youtubeVideoId(p.videoUrl||"");
    return {kind:"projects",path,title:plain(getL(p.title,locale)),subtitle:"",description:excerpt(getL(p.description,locale)),label:"Work",photo:p.image?.startsWith("https://")?p.image:yt?`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`:null};
  }
  if(kind==="devis"){
    const p=data.quotes?.services.find(s=>s.id===id && s.show);
    return p?{kind:"work",path,title:plain(getL(p.pageTitle,locale)),subtitle:"",description:excerpt(getL(p.pageIntro,locale)),label:"Work"}:null;
  }
  const item=(await lightCards(locale)).find(x=>x.id===id);
  if(!item)return null;
  return {kind:item.kind==="video"?"video":item.kind==="image"?"image":"lights",path,title:(item.text||item.author||"Lights").slice(0,160),subtitle:item.author,description:item.text||sectionCopy.lights[locale][2],label:"Lights",photo:item.thumb || (item.kind==="image"?item.mediaUrl:null),article:true};
});
const shareSchemaRevision = 1;

export function cardRevision(card:Card,locale:NativeLocale) {
  return textKey(JSON.stringify([shareSchemaRevision,process.env.CARD_ART_REVISION,locale,card])).slice(0,16);
}

export function cardHref(card:Card,locale:NativeLocale) {
  return `${SITE_ORIGIN}/cards/${locale}${card.path==="/"?"/home":card.path}/${cardRevision(card,locale)}.jpg`;
}

export function shareHref(card:Card,locale:NativeLocale,routes?:ArticleRoutes) {
  const destination = new URL(languageUrl(card.path,locale,routes),SITE_ORIGIN);
  destination.searchParams.set("card",cardRevision(card,locale));
  return destination.href;
}

export async function cardRevisions(path:string,locale:NativeLocale) {
  const data = await editionData(locale);
  path=unprefix(path,articleRoutes(data.socialPosts));
  const paths = new Set([...Object.keys(staticKinds),path]);
  const scopeView=scopeViewForPath(path);
  if(path==="/" || path==="/notes" || path==="/air" || scopeView){
    for(const post of data.socialPosts){
      const section = post.universe==="air"?"/air":"/notes";
      if(path===section || (path==="/" && section==="/notes") || (scopeView && section==="/air" && inScopeView(post,scopeView,data.scopeCatalog))) paths.add(section+"/"+post.id);
    }
  } else if(path==="/lights"){
    for(const item of await lightCards(locale)) paths.add("/lights/"+item.id);
  }
  const cards = await Promise.all([...paths].map(route=>cardFor(route,locale)));
  return Object.fromEntries(cards.filter(card=>card!==null).map(card=>[card.path,cardRevision(card,locale)]));
}

export async function pageMetadata(path?:string):Promise<Metadata>{
  const {locale,language,path:requested,shareVariant}=await editionRequest();
  const actual=path || requested;
  const card=await cardFor(actual,locale);
  if(!card)return {title:locale==="en"?"Page unavailable":"Page indisponible",robots:{index:false,follow:false}};
  const routes=articleRoutes((await editionData(locale)).socialPosts);
  let url=SITE_ORIGIN+languageUrl(card.path,locale,routes);
  let ogLocale=locale==="en"?"en_US":"fr_FR";
  let title=card.seoTitle?card.seoTitle+" — Patrick Roziel":card.kind==="book"?[card.title,card.subtitle,"Patrick Roziel"].filter(Boolean).join(" — "):card.title==="Patrick Roziel"?card.title+" — "+card.subtitle:card.title+" — Patrick Roziel";
  let description=card.seoDescription||card.description;
  const languages:Record<string,string>={en:SITE_ORIGIN+languageUrl(card.path,"en",routes),fr:SITE_ORIGIN+languageUrl(card.path,"fr",routes),"x-default":SITE_ORIGIN+languageUrl(card.path,"en",routes)};
  const localized=process.env.MODULAR_RENDER==="sandbox-v2" && process.env.VERCEL_ENV==="preview";
  if(card.path.startsWith("/notes/") && (card.kind==="book" || localized)){
    const id=card.path.slice(7);
    const original=await getPublicNote(id);
    const polish=card.kind==="book" ? await approvedPolish(original??undefined) : undefined;
    if(polish) languages.pl=SITE_ORIGIN+polishArticlePath(id,routes);
    const spanish=localized && original ? storedSpanish(original) : null;
    if(spanish) languages.es=SITE_ORIGIN+languageUrl(card.path,"es",routes);
    if(language==="es" && spanish){
      url=languages.es;
      ogLocale="es_ES";
      title=plain(spanish.title)+" — Patrick Roziel";
      description=plain(spanish.subtitle||excerpt(spanish.body));
    }
  }
  if(/^\/(notes|air)\/[^/]+$/.test(card.path)){
    const id=card.path.split("/")[2];
    const english:EnglishPost|undefined=(await editionIndex("en")).get(id);
    if(english?.editionState==="pending" && !english.nativeEnglish){delete languages.en;languages["x-default"]=languages.fr;}
  }
  const image={url:cardHref(card,locale),width:1200,height:630,type:"image/jpeg",alt:ogLocale==="es_ES"?title:[card.title,card.subtitle].filter(Boolean).join(" — ")};
  return {title,description,alternates:{canonical:url,languages},
    robots:{index:!card.pending,follow:true},other:card.version?{"pr-editorial-version":card.version}:undefined,
    openGraph:{type:card.article?"article":card.kind==="work"?"profile":"website",siteName:"Patrick Roziel",url:shareVariant && ogLocale!=="es_ES"?shareHref(card,locale,routes):url,title,description,locale:ogLocale,alternateLocale:locale==="en"?"fr_FR":"en_US",images:[image]},
    twitter:{card:"summary_large_image",title,description,images:[image]}};
}
