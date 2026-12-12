import { getL, type LocalizedString } from "@/lib/i18n-content";
import type { SocialPost } from "@/lib/types";

export const scopeRubrics = ["experiences", "power-influence", "films", "series", "music-videos"] as const;
export type ScopeRubric = (typeof scopeRubrics)[number];
export type AudiovisualReference = { season?: number; episode?: number };
export type ScopePlacement = {
  rubricId?: ScopeRubric | null;
  collectionId?: string | null;
  workId?: string | null;
  audiovisualReferences?: AudiovisualReference[];
  spoilerWarning?: LocalizedString | null;
  scopeNumbering?: "auto" | "manual" | "none";
};
type CatalogEntry = {
  id: string;
  title: LocalizedString;
  subtitle?: LocalizedString;
  description?: LocalizedString;
  coverUrl?: string;
};
export type AudiovisualWork = CatalogEntry & { rubricId: ScopeRubric };
export type ScopeCollection = CatalogEntry & { rubricId?: ScopeRubric; workId?: string };
export type ScopeCatalog = { works: AudiovisualWork[]; collections: ScopeCollection[] };

export const scopeCopy = {
  en: {
    experiences: "Experiences", "power-influence": "Power & Influence",
    title: "Beyond the Screen", films: "Films", series: "TV Series", "music-videos": "Music Videos", all: "All articles",
    editorialSeries: "Editorial Series", musicDescription: "Music videos as a lens on visual storytelling, symbolism, cultural references and the dialogue between lyrics, music and images.",
    collections: "Collections", independent: "Standalone articles", works: "Works",
    empty: "The first analysis is yet to be published.", editorialEpisode: "Editorial episode",
    season: "Season", episode: "Episode", spoilers: "Spoiler warning", references: "Episodes discussed",
    description: [
      "Beyond the Screen explores what fictional stories reveal about our behaviour, beliefs, contradictions and relationships.",
      "Through film and television, Scope examines the psychological, social, philosophical, spiritual and symbolic mechanisms that shape our understanding of human beings and the world.",
      "The aim is not merely to analyse the stories these works tell, but to explore the questions they raise beyond their narratives.",
    ],
  },
  fr: {
    experiences: "Expériences", "power-influence": "Pouvoir & influence",
    title: "Au-delà de l’écran", films: "Films", series: "Séries", "music-videos": "Clips musicaux", all: "Tous les articles",
    editorialSeries: "Séries éditoriales", musicDescription: "Les clips musicaux comme supports d’analyse de la narration visuelle, des symboles, des références culturelles et du dialogue entre paroles, musique et images.",
    collections: "Collections", independent: "Articles indépendants", works: "Œuvres",
    empty: "La première analyse reste à paraître.", editorialEpisode: "Épisode éditorial",
    season: "Saison", episode: "Épisode", spoilers: "Avertissement de spoilers", references: "Épisodes abordés",
    description: [
      "Au-delà de l’écran explore ce que les œuvres de fiction révèlent de nos comportements, de nos croyances, de nos contradictions et de nos relations.",
      "À travers le cinéma et les séries, Scope interroge les mécanismes psychologiques, sociaux, philosophiques, spirituels et symboliques qui façonnent notre compréhension de l’être humain et du monde.",
      "Il ne s’agit pas seulement d’analyser ce que raconte une œuvre, mais de comprendre ce qu’elle permet de questionner au-delà de son récit.",
    ],
  },
} as const;

export const powerInfluenceDescription = {
  fr: "Explorer les mécanismes par lesquels les individus, les organisations, les institutions et les systèmes de croyances influencent nos perceptions, nos décisions et nos comportements. De la persuasion à la coercition, de la communication à la propagande, des relations interpersonnelles aux rapports de force géopolitiques, cette rubrique interroge les différentes formes de pouvoir, leurs usages, leurs dérives et leurs conséquences sur les libertés individuelles et collectives.",
  en: "Exploring the mechanisms through which individuals, organisations, institutions and belief systems influence our perceptions, decisions and behaviours. From persuasion to coercion, from communication to propaganda, and from interpersonal relationships to geopolitical power dynamics, this section examines the different forms of power, their uses, their abuses and their consequences for individual and collective freedoms.",
};

export const initialScopeCatalog: ScopeCatalog = {
  works: [{id:"servant",rubricId:"series",title:{fr:"Servant",en:"Servant"}}],
  collections: [
    {id:"france-desillusion",rubricId:"experiences",title:{fr:"La France, pays de la désillusion !",en:"France: The Land of Disillusionment!"}},
    {id:"discours-influence",rubricId:"power-influence",title:{fr:"Discours & influence : la fabrique de l'opinion",en:"Discourse & influence: how opinions are shaped"}},
    {
      id:"servant",rubricId:"series",workId:"servant",
      title:{fr:"Servant — Anatomie d’une famille",en:"Servant — Anatomy of a Family"},
      subtitle:{fr:"Entre foi, culpabilité, contrôle et désillusion.",en:"Between faith, guilt, control and disillusionment."},
    },
  ],
};

export function getScopeCatalog(value?:ScopeCatalog): ScopeCatalog {
  const catalog = value ?? initialScopeCatalog;
  return { ...catalog, collections: catalog.collections.map(c => {
    if(c.id === "france-desillusion") return { ...c, rubricId: "experiences" as const, title: { ...c.title, en: "France: The Land of Disillusionment!" } };
    if(c.id === "discours-influence") return { ...c, rubricId: "power-influence" as const };
    return c;
  }) };
}

const legacyCollectionIds: Record<string,string> = {
  "la france, pays de la désillusion !":"france-desillusion",
  "discours & influence : la fabrique de l'opinion":"discours-influence",
};
const historicalMembers: Record<string,readonly string[]> = {
  "france-desillusion":[
    "59f8db18-ff14-4a09-bc3f-30c57766e31f","7f75260a-23d3-42b7-9a92-59b78e719ea0",
    "31bd4a5c-4632-498d-955e-a7163a59911d","147fbf0c-69d4-431c-bec9-9e72657eff86",
    "dbc9fa01-54de-45bd-af73-61e483050ace","a4c26d00-73ba-4a63-8cfe-202612030013",
    "a4c26d00-73ba-4a63-8cfe-202612030014","a4c26d00-73ba-4a63-8cfe-202612040008",
  ],
  "discours-influence":[
    "80887fda-4296-49dc-b67a-fed977ae222f","a4715f71-e99d-46c8-a109-390a3c4f8382",
    "8c29a6d4-1307-4e56-9a1f-37f8d2b04c65","a4c26d00-73ba-4a63-8cfe-202612030011",
    "a4c26d00-73ba-4a63-8cfe-202612030012","a4c26d00-73ba-4a63-8cfe-202612030023",
  ],
};

export function scopeCollectionOf(post: Partial<Pick<SocialPost,"id"|"universe"|"collectionId"|"subtitle">>) {
  if (post.universe !== "air") return null;
  if (post.collectionId !== undefined) return post.collectionId;
  const name = getL(post.subtitle,"fr").trim().replaceAll("’","'").toLocaleLowerCase("fr");
  return legacyCollectionIds[name] ?? Object.keys(historicalMembers).find(id=>historicalMembers[id].includes(post.id??"")) ?? null;
}

/** Personal testimony and right-of-reply notices belong to this Scope collection only. */
export function scopeNoticesVisible(post: Partial<Pick<SocialPost,"id"|"universe"|"collectionId"|"subtitle">>) {
  return post.universe === "air" && scopeCollectionOf(post) === "france-desillusion";
}

export function scopeRubricOf(post: Pick<SocialPost,"rubricId"|"category"> & Partial<Pick<SocialPost,"id"|"universe"|"collectionId"|"subtitle">>): ScopeRubric | null {
  const collection=scopeCollectionOf(post);
  return post.rubricId ?? (collection==="france-desillusion"?"experiences":collection==="discours-influence"?"power-influence":post.category === "Films" ? "films" : post.category === "Séries" ? "series" : post.category === "Clips musicaux" ? "music-videos" : null);
}

export function editorialNumber(episode?: string | null) {
  const match = episode?.trim().match(/^(?:épisode\s+|episode\s+)?(\d+)$/i);
  return match ? Number(match[1]) : null;
}

export function ordinalPost(a:SocialPost,b:SocialPost) {
  return (editorialNumber(a.episode) ?? Infinity) - (editorialNumber(b.episode) ?? Infinity) || b.date.localeCompare(a.date);
}

export type ScopeView = {rubric:ScopeRubric} | {collection:string} | {work:string};
export function scopeViewPath(view: ScopeView) {
  return "rubric" in view ? "/air/"+view.rubric : "work" in view ? "/air/works/"+view.work : "/air/collections/"+view.collection;
}

export function inScopeView(post: SocialPost,view?:ScopeView,catalog?:ScopeCatalog) {
  if(!view)return true;
  if("rubric" in view)return scopeRubricOf(post)===view.rubric;
  if("collection" in view)return scopeCollectionOf(post)===view.collection;
  const workId = post.workId ?? getScopeCatalog(catalog).collections.find(x=>x.id===scopeCollectionOf(post))?.workId;
  return workId===view.work;
}

export function scopeViewForPath(path:string): ScopeView | undefined {
  const rubric=path.slice("/air/".length);
  if(path.startsWith("/air/") && (scopeRubrics as readonly string[]).includes(rubric))return {rubric:rubric as ScopeRubric};
  const match=path.match(/^\/air\/(collections|works)\/([a-z0-9][a-z0-9-]{0,79})$/);
  if(match)return match[1]==="collections"?{collection:match[2]}:{work:match[2]};
}

export function scopeViewEntry(view:ScopeView,catalog:ScopeCatalog) {
  if("collection" in view)return catalog.collections.find(c=>c.id===view.collection);
  if("work" in view)return catalog.works.find(w=>w.id===view.work);
  return {id:view.rubric,title:{en:scopeCopy.en[view.rubric],fr:scopeCopy.fr[view.rubric]}};
}

export function scopeSeriesLabel(post: SocialPost, catalog: ScopeCatalog | undefined, locale: "fr" | "en") {
  const collection = getScopeCatalog(catalog).collections.find(c => c.id === scopeCollectionOf(post));
  const title = getL(collection?.title ?? post.subtitle, locale).trim();
  const episode = post.episode?.trim().replace(/^(?:épisode|episode)\s+/i, "");
  return [title, episode ? scopeCopy[locale].episode + " " + episode : ""].filter(Boolean).join(" · ");
}
