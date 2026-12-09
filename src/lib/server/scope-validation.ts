import { z } from "zod";
import type { SocialPost } from "@/lib/types";
import { getScopeCatalog, scopeCollectionOf, scopeRubricOf, scopeRubrics, editorialNumber, initialScopeCatalog, type ScopeCatalog } from "@/lib/scope";

const identifier = z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/);
const bilingualTitle = z.object({fr:z.string().trim().min(1).max(200),en:z.string().trim().min(1).max(200)}).strict();
const translation = z.object({fr:z.string().max(3500).optional(),en:z.string().max(3500).optional(),pl:z.string().max(3500).optional(),es:z.string().max(3500).optional()}).strict();
const coverUrl = z.string().max(2000).url().refine(value=>{
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password;
}, "La couverture doit utiliser une URL HTTPS.");
const entry = {id:identifier,title:bilingualTitle,subtitle:translation.optional(),description:translation.optional(),coverUrl:coverUrl.optional()};
const work = z.object({...entry,rubricId:z.enum(scopeRubrics)}).strict();
const collection = z.object({...entry,rubricId:z.enum(scopeRubrics).optional(),workId:identifier.optional()}).strict();
export const scopeCatalogSchema = z.object({works:z.array(work).max(250),collections:z.array(collection).max(250)}).strict();
export const scopePlacementFields = {
  rubricId:z.enum(scopeRubrics).nullable().optional(),
  collectionId:identifier.nullable().optional(),
  workId:identifier.nullable().optional(),
  audiovisualReferences:z.array(z.object({season:z.number().int().min(1).max(999).optional(),episode:z.number().int().min(1).max(9999).optional()}).strict().refine(x=>x.season!==undefined || x.episode!==undefined)).max(25).optional(),
  spoilerWarning:translation.nullable().optional(),
  scopeNumbering:z.enum(["auto","manual","none"]).optional(),
};
const placementSchema = z.object(scopePlacementFields);

export class ScopeValidationError extends Error {}

export function validateScopeCatalog(raw:ScopeCatalog|undefined, posts: SocialPost[]) {
  const parsed = scopeCatalogSchema.safeParse(getScopeCatalog(raw));
  if(!parsed.success)throw new ScopeValidationError(parsed.error.issues[0]?.message || "Catalogue Scope invalide.");
  const catalog=parsed.data;
  if (new Set(catalog.works.map(x=>x.id)).size!==catalog.works.length || new Set(catalog.collections.map(x=>x.id)).size!==catalog.collections.length) throw new ScopeValidationError("Un identifiant de catalogue est déjà utilisé.");
  for(const item of initialScopeCatalog.collections){
    if(item.id!=="servant" && !catalog.collections.some(x=>x.id===item.id && x.rubricId===item.rubricId && !x.workId)) throw new ScopeValidationError("Conserve les collections historiques dans leurs rubriques de Scope.");
  }
  for(const c of catalog.collections){
    if(!c.workId)continue;
    const target=catalog.works.find(w=>w.id===c.workId);
    if(!target || target.rubricId!==c.rubricId) throw new ScopeValidationError("L’œuvre et la collection doivent relever de la même rubrique.");
  }
  // Catalogue edits must not orphan existing publications, including private drafts.
  for(const post of posts) if(post.collectionId || post.workId || post.rubricId) normalizeScopePlacement({...post,scopeNumbering:undefined},post,catalog,posts);
  return catalog;
}

export function normalizeScopePlacement(post:SocialPost,before:SocialPost|null|undefined,raw:ScopeCatalog|undefined,posts:SocialPost[]): SocialPost {
  if(!placementSchema.safeParse(post).success) throw new ScopeValidationError("Champs Scope invalides.");
  const rubric=scopeRubricOf(post), structured=post.workId || post.collectionId || post.rubricId || post.audiovisualReferences?.length || post.spoilerWarning || post.scopeNumbering;
  if(post.universe!=="air"){
    if(rubric || structured)throw new ScopeValidationError("Les analyses audiovisuelles doivent être publiées dans Scope.");
    return post;
  }
  if(!structured && !rubric)return post;
  const catalog=getScopeCatalog(raw);
  const collectionId=scopeCollectionOf(post);
  const collection=collectionId ? catalog.collections.find(x=>x.id===collectionId) : undefined;
  const artwork=post.workId ? catalog.works.find(x=>x.id===post.workId) : undefined;
  if(collectionId && !collection || post.workId && !artwork)throw new ScopeValidationError("Choisis un identifiant présent dans le catalogue Scope.");
  if(collection?.rubricId && rubric!==collection.rubricId || artwork && rubric!==artwork.rubricId || collection?.workId && artwork && artwork.id!==collection.workId) throw new ScopeValidationError("La rubrique, l’œuvre et la collection doivent être compatibles.");
  if(post.audiovisualReferences?.length && rubric!=="series")throw new ScopeValidationError("Les références de saisons et épisodes audiovisuels nécessitent la rubrique Séries.");
  if(post.spoilerWarning && !rubric)throw new ScopeValidationError("L’avertissement de spoilers nécessite une rubrique audiovisuelle.");
  const result={...post};
  if(rubric){
    result.rubricId=rubric;
    if(rubric==="films" || rubric==="series" || rubric==="music-videos") result.category=rubric==="films"?"Films":rubric==="series"?"Séries":"Clips musicaux";
  }
  const members=collectionId ? posts.filter(x=>x.id!==post.id && scopeCollectionOf(x)===collectionId) : [];
  if(post.scopeNumbering==="none") result.episode=null;
  if(post.scopeNumbering==="auto"){
    if(!collectionId)throw new ScopeValidationError("La numérotation automatique nécessite une collection.");
    const retained=before && scopeCollectionOf(before)===collectionId ? editorialNumber(before.episode) : null;
    result.episode=String(retained ?? Math.max(0,...members.map(x=>editorialNumber(x.episode) ?? 0))+1);
  }
  if(post.scopeNumbering==="manual" || post.scopeNumbering==="auto"){
    const value=editorialNumber(result.episode);
    if(!value || value>99999)throw new ScopeValidationError("Le numéro éditorial doit être un entier positif.");
    if(members.some(x=>editorialNumber(x.episode)===value))throw new ScopeValidationError("Ce numéro est déjà utilisé dans cette collection.");
  }
  return result;
}
