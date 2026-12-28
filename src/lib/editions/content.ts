import { scopeCollectionOf } from "@/lib/scope";
import type { PortfolioData, SocialPost } from "@/lib/types";
import { NOTE_MARKER } from "@/lib/explanatory-notes";
import { translateField, textKey } from "./text";

export type EditionState = "translated" | "reviewed" | "pending";
export type EnglishPost = SocialPost & { editionState?: EditionState; nativeEnglish?: boolean };
type Lookup = (text: string) => string | undefined;
const flatTextFields = new Set(["text", "body", "caption", "alt", "title", "subtitle", "articleSubtitle", "description", "longDescription", "noticeIntro", "noticeReply", "bio", "eyebrow", "label", "intro", "reply","technologies","tags"]);
const literalKeys = new Set(["url","id","slug","href","src","name","company","author","source","fileName","bookCoverName","coverVideoName","locale"]);
const locales = new Set(["fr","en","es","pl"]);

function field(source: string, lookup: Lookup, pending: () => void) {
  const result = translateField(source, lookup);
  if (!result.complete) pending();
  // `translateField` keeps source text for pieces with no translation. Returning
  // that complete mixed-language string is safer than turning a validated
  // field into an empty string because one caption, keyword, or alt is missing.
  return result.text;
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
  const notices = { noticeIntro: source.noticeIntro, noticeReply: source.noticeReply };
  delete source.noticeIntro;
  delete source.noticeReply;
  delete source.englishSources;
  delete source.explanatoryNotes;
  const projected = visit(source,"",lookup,() => { complete = false; }) as EnglishPost;
  for (const key of ["noticeIntro", "noticeReply"] as const) {
    const value = notices[key];
    const en = typeof value === "object" ? value?.en : undefined;
    if (en?.trim()) projected[key] = { en };
    else if (value) {
      const fr = typeof value === "string" ? value : value.fr ?? "";
      const translated = translateField(fr, lookup);
      if (translated.complete && translated.text.trim()) projected[key] = { en: translated.text };
    }
  }
  // Notes are editorial content in their own right; a French note is never
  // automatically presented as a verified English note.
  if (post.explanatoryNotes) projected.explanatoryNotes = { en: post.explanatoryNotes.en ?? [] };
  const englishBody = typeof projected.description === "string" ? projected.description : projected.description?.en ?? "";
  // Keep the original editions available when deciding whether a media item
  // is genuinely unplaced or belongs exclusively to another language.
  const sourceBodies = typeof post.description === "string"
    ? [post.description]
    : Object.values(post.description ?? {}).filter((value): value is string => typeof value === "string");
  projected.inlineMedia = projected.inlineMedia?.filter(media => {
    const marker = `[[MEDIA:${media.id}]]`;
    return englishBody.includes(marker) || !sourceBodies.some(body => body.includes(marker));
  });
  const englishIds=new Set((post.explanatoryNotes?.en??[]).map(note=>note.id));
  const missingNote=[...englishBody.matchAll(NOTE_MARKER)].some(match=>!englishIds.has(match[1]));
  if(missingNote)complete=false;
  // A secondary label may still need translation on an otherwise reviewed edition.
  // Use the source after the stale translation checks above.
  const hasEnglish=(v:SocialPost["title"]|undefined)=>typeof v==="object"&&!!v?.en?.trim();
  projected.nativeEnglish=!missingNote && !post.contentHidden && post.visible!==false &&
    hasEnglish(source.title) && hasEnglish(source.description) &&
    typeof source.description==="object" && source.description.en!==source.description.fr &&
    (post.category!=="Livre"||hasEnglish(source.subtitle));
  // Translation completeness is editorial metadata, never a publication gate.
  // Keep the source-backed text and media visible while a missing translation
  // is reviewed; otherwise a secondary untranslated field could blank a whole
  // article in the English edition.
  projected.editionState = !complete ? "pending" : typeof source.description === "object" && source.description?.en && source.description.en !== source.description.fr ? "reviewed" : "translated";
  return projected;
}

export function englishPortfolio(data: PortfolioData, lookup: Lookup): PortfolioData {
  const { socialPosts, scopeCatalog, ...rest } = data;
  const base = visit(rest,"",lookup,() => {}) as Omit<PortfolioData, "socialPosts">;
  return { ...base, ...(scopeCatalog ? {scopeCatalog} : {}), socialPosts: socialPosts.map(post => englishPost(post,lookup)) };
}
