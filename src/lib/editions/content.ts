import { scopeCollectionOf } from "@/lib/scope";
import { findSkillByLabel } from "@/lib/skills";
import { getL } from "@/lib/i18n-content";
import type { PortfolioData, SocialPost } from "@/lib/types";
import { NOTE_MARKER } from "@/lib/explanatory-notes";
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

function visit(value: unknown, key: string, lookup: Lookup, pending: () => void, preferManual = false): unknown {
  if (typeof value === "string") {
    return flatTextFields.has(key) && value ? field(value, lookup, pending) : value;
  }
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(item => visit(item, key, lookup, pending, preferManual));
  const obj = value as Record<string, unknown>;
  if (Object.keys(obj).some(k => locales.has(k)) && Object.keys(obj).every(k => locales.has(k))) {
    const fr = typeof obj.fr === "string" ? obj.fr : "";
    const en = typeof obj.en === "string" && obj.en.trim() && (preferManual || obj.en !== fr || !fr) ? obj.en : field(fr, lookup, pending);
    return { en };
  }
  return Object.fromEntries(Object.entries(obj).map(([k,v]) => [k, literalKeys.has(k) && typeof v === "string" ? v : visit(v,k,lookup,pending,preferManual)]));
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
  delete source.explanatoryNotes;
  const projected = visit(source,"",lookup,() => { complete = false; }) as EnglishPost;
  // Notes are editorial content in their own right; a French note is never
  // automatically presented as a verified English note.
  if (post.explanatoryNotes) projected.explanatoryNotes = { en: post.explanatoryNotes.en ?? [] };
  const englishBody = typeof projected.description === "string" ? projected.description : projected.description?.en ?? "";
  const englishIds=new Set((post.explanatoryNotes?.en??[]).map(note=>note.id));
  if ([...englishBody.matchAll(NOTE_MARKER)].some(match=>!englishIds.has(match[1]))) complete=false;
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
  // Work is edited by language. Even an English text identical to French can
  // be a deliberate manual choice (a proper name, acronym or technical term).
  // Do not change the historic projection rules for Notes, Scope or Lights.
  const workKeys=new Set(["profile","experiences","projects","skills","education","languages","sectionLabels","nav","contact","quotes","mainShowreel","featureVideos","languagesSection"]);
  const base=Object.fromEntries(Object.entries(rest).map(([key,value])=>[key,visit(value,key,lookup,()=>{},workKeys.has(key))])) as Omit<PortfolioData,"socialPosts">;
  // Associations are resolved against the original data, not a separately
  // machine-translated tag. The saved tag strings and stable skill IDs remain
  // unchanged. If a translation already resolves to the same skill, keep it.
  function tags(original:string[]|undefined,translated:string[]|undefined){
    if(!original||!translated)return translated;
    return original.map((label,i)=>{
      const skill=findSkillByLabel(data.skills??[],label);
      const rendered=translated[i]||label;
      if(!skill||findSkillByLabel(base.skills??[],rendered)?.id===skill.id)return rendered;
      const translatedSkill=(base.skills??[]).find(s=>s.id===skill.id);
      return translatedSkill?getL(translatedSkill.name,"en")||rendered:rendered;
    });
  }
  if(base.experiences&&data.experiences)base.experiences=base.experiences.map((e,i)=>({...e,technologies:tags(data.experiences[i]?.technologies,e.technologies)}));
  if(base.projects&&data.projects)base.projects=base.projects.map((p,i)=>({...p,tags:tags(data.projects[i]?.tags,p.tags)??p.tags}));
  if(base.contact&&data.contact)base.contact={...base.contact,widgetSkillTags:tags(data.contact.widgetSkillTags,base.contact.widgetSkillTags)??base.contact.widgetSkillTags};
  return { ...base, ...(scopeCatalog ? {scopeCatalog} : {}), socialPosts: socialPosts.map(post => englishPost(post,lookup)) };
}
