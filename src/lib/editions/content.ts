import { scopeCollectionOf } from "@/lib/scope";
import type { PortfolioData, SocialPost } from "@/lib/types";
import { translateField, textKey } from "./text";

export type EditionState = "translated" | "reviewed" | "pending";
export type EnglishPost = SocialPost & { editionState?: EditionState };
type Lookup = (text: string) => string | undefined;
const flatTextFields = new Set(["text", "body", "caption", "alt", "title", "subtitle", "articleSubtitle", "description", "longDescription", "noticeIntro", "noticeReply", "bio", "eyebrow", "label", "intro", "reply","technologies","tags"]);
const literalKeys = new Set(["url","id","slug","href","src","name","company","author","source","fileName","bookCoverName","coverVideoName"]);
const locales = new Set(["fr","en","es","pl"]);

function field(source: string, lookup: Lookup, pending: () => void) {
  const result = translateField(source, lookup);
  if (!result.complete) pending();
  return result.complete ? result.text : "";
}

function visit(value: unknown, key: string, lookup: Lookup, pending: () => void): unknown {
  if (typeof value === "string") {
    return flatTextFields.has(key) && value ? field(value, lookup, pending) : value;
  }
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(item => visit(item, key, lookup, pending));
  const obj = value as Record<string, unknown>;
  if (Object.keys(obj).some(k => locales.has(k)) && Object.keys(obj).every(k => locales.has(k))) {
    const fr = typeof obj.fr === "string" ? obj.fr : "";
    const en = typeof obj.en === "string" && obj.en.trim() && (obj.en !== fr || !fr) ? obj.en : field(fr, lookup, pending);
    return { en };
  }
  return Object.fromEntries(Object.entries(obj).map(([k,v]) => [k, literalKeys.has(k) && typeof v === "string" ? v : visit(v,k,lookup,pending)]));
}

export function englishPost(post: SocialPost, lookup: Lookup): EnglishPost {
  let complete = true;
  const source={...post};
  const collectionId = scopeCollectionOf(post);
  if(collectionId) source.collectionId = collectionId;
  for(const field of ["title","subtitle","articleSubtitle","description","noticeIntro","noticeReply"] as const){
    const v=source[field], stamp=post.englishSources?.[field];
    if(stamp && typeof v==="object" && v?.en && stamp!==textKey(v.fr||""))source[field]={...v,en:undefined};
  }
  delete source.englishSources;
  const projected = visit(source,"",lookup,() => { complete = false; }) as EnglishPost;
  if (!complete) {
    // Serve one coherent edition; the French original remains available at its own URL.
    projected.description = { en: "", fr: "" };
    projected.inlineMedia = [];
  }
  projected.editionState = !complete ? "pending" : typeof source.description === "object" && source.description?.en && source.description.en !== source.description.fr ? "reviewed" : "translated";
  return projected;
}

export function englishPortfolio(data: PortfolioData, lookup: Lookup): PortfolioData {
  const { socialPosts, scopeCatalog, ...rest } = data;
  const base = visit(rest,"",lookup,() => {}) as Omit<PortfolioData, "socialPosts">;
  return { ...base, ...(scopeCatalog ? {scopeCatalog} : {}), socialPosts: socialPosts.map(post => englishPost(post,lookup)) };
}
