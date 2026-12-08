import { randomUUID } from "node:crypto";
import { z } from "zod";
import { parseDocument } from "htmlparser2";
import type { StoredContent } from "@/lib/server/portfolio-db";
import { EditorialError, requireScope, type Principal } from "./config";
import { sha256 } from "./crypto";
import { stableJson, validateRichText } from "./model";
import type { EditorialStore } from "./service";

type Row = Record<string, unknown>;
const locales = ["fr", "en", "pl", "es"] as const;
export const workKinds = ["profile","experiences","projects","skills","education","languages","sectionLabels","contact","quotes","services","mainShowreel","featureVideos","heroBadges","quickContactLinks","skillIcons","languageOutlines","experienceMedia","educationMedia","extraDocuments"] as const;
export const workKind = z.enum(workKinds);
type Kind = z.infer<typeof workKind>;
export const workTarget = z.object({kind:workKind,id:z.string().min(1).max(160).optional(),parentId:z.string().min(1).max(160).optional()}).strict();
type Target = z.infer<typeof workTarget>;
const hash = (v:unknown) => sha256(stableJson(v));
const version = z.string().regex(/^[a-f0-9]{64}$/);
export const workChange = z.object({field:z.string().min(1).max(100),locale:z.enum(locales),text:z.string().min(1).max(100000)}).strict();
const secureUrl=z.string().max(2048).refine(v=>{try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}},"URL HTTPS requise.");
const nullableUrl=secureUrl.nullable();
const date=z.string().regex(/^\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/);
export const workDetails=z.object({
  startDate:date.optional(),endDate:date.nullable().optional(),year:z.string().min(1).max(100).optional(),
  technologies:z.array(z.string().min(1).max(160)).max(100).optional(),tags:z.array(z.string().min(1).max(160)).max(100).optional(),
  link:secureUrl.optional(),github:secureUrl.optional(),mediaType:z.enum(["image","youtube","x"]).optional(),
  image:nullableUrl.optional(),videoUrl:nullableUrl.optional(),videoType:z.enum(["none","file","youtube","x"]).optional(),
  fallbackImageUrl:nullableUrl.optional(),level:z.number().min(0).max(100).optional(),show:z.boolean().optional(),
  photo:nullableUrl.optional(),showreelUrl:secureUrl.optional(),cvUrl:nullableUrl.optional(),src:nullableUrl.optional(),
  url:secureUrl.optional(),alt:z.string().max(300).optional(),credit:z.string().max(300).optional(),license:z.string().max(120).optional(),
  emoji:z.string().max(30).optional(),href:secureUrl.optional()
}).strict();
const detailFields:Partial<Record<Kind,readonly string[]>>={
  profile:["photo","showreelUrl","cvUrl"],experiences:["startDate","endDate","technologies"],projects:["tags","link","github","mediaType","image","videoUrl"],
  skills:["level","image"],education:["year"],languages:["videoUrl","videoType","fallbackImageUrl"],
  services:["show"],mainShowreel:["videoType","videoUrl","fallbackImageUrl"],featureVideos:["videoType","videoUrl","fallbackImageUrl"],
  skillIcons:["src","emoji"],experienceMedia:["url","alt","credit","license"],educationMedia:["url","alt","credit","license"],
  extraDocuments:["show"],quickContactLinks:["href"],contact:["showreelUrl"]
};
const createKinds=["experiences","projects","skills","education","languages","featureVideos"] as const;
export const workCreate=z.object({kind:z.enum(createKinds),id:z.string().uuid(),changes:z.array(workChange).min(1).max(100),details:workDetails.optional()}).strict();

export const workPrepare = z.object({target:workTarget,expectedVersion:version,changes:z.array(workChange).max(100).default([]),details:workDetails.optional()}).strict();
export const workCommit = z.object({planId:z.string().uuid(),contentSha256:version,requestId:z.string().uuid()}).strict();
const localizedFields: Record<Kind,readonly string[]> = {
  profile:["title","bio","location","experienceBadge"],experiences:["company","role","location","description"],
  projects:["title","description","longDescription"],skills:["name","category","description"],
  education:["degree","school","detail"],languages:["name","level"],
  sectionLabels:["experienceEyebrow","projectsEyebrow","skillsEyebrow","educationEyebrow","languagesEyebrow","languagesDescription"],
  contact:["sectionEyebrow","sectionTitle","introText","emailLabel","phoneLabel","showreelLabel","copyEmailLabel","formTitle","formSubmitLabel","heroShowreelLabel","heroCvLabel","heroPhoneLabel","heroEmailLabel","widgetQuickContactTitle","widgetSkillsTitle","widgetAvailabilityTitle","widgetAvailabilityText"],
  quotes:["sectionEyebrow","sectionTitle","sectionDescription"],services:["buttonLabel","pageTitle","pageIntro"],
  mainShowreel:["title"],featureVideos:["title","description"],heroBadges:["text"],quickContactLinks:["label"],
  skillIcons:["label"],languageOutlines:["label"],experienceMedia:["caption"],educationMedia:["caption"],extraDocuments:["label"]
};
const singletons = new Set<Kind>(["profile","sectionLabels","contact","quotes","mainShowreel"]);
const arrays = new Set<Kind>(["experiences","projects","skills","education","languages","featureVideos"]);
const parentArrays: Partial<Record<Kind, {root:string;child:string}>> = {
  services:{root:"quotes",child:"services"},heroBadges:{root:"profile",child:"heroBadges"},quickContactLinks:{root:"contact",child:"quickContactLinks"}
};
const nestedArrays: Partial<Record<Kind,{root:string;child:string}>> = {
  skillIcons:{root:"skills",child:"icons"},languageOutlines:{root:"languages",child:"outlines"},
  experienceMedia:{root:"experiences",child:"media"},educationMedia:{root:"education",child:"media"}
};
const extraIds=["personalCv","portfolioPdf","businessCard"];
function row(value:unknown):Row|null {return value && typeof value==="object"&&!Array.isArray(value)?value as Row:null;}
function list(value:unknown):Row[] {return Array.isArray(value)?value.filter((v):v is Row=>row(v)!==null):[];}
function unique(value:unknown,id:string|undefined):Row|null {
  if(!id)return null;
  const found=list(value).filter(r=>r.id===id);
  if(found.length>1)throw new EditorialError("ambiguous_id","Identifiant Work non unique.",409);
  return found[0]??null;
}
function fail(message:string):never {throw new EditorialError("work_target",message,400);}
function getRow(data:Row,target:Target):Row|null {
  const {kind,id,parentId}=target;
  if(singletons.has(kind)){if(id||parentId)fail("Cet élément ne possède pas d’identifiant.");return row(data[kind]);}
  if(!id)fail("Identifiant Work requis.");
  if(arrays.has(kind)){if(parentId)fail("parentId inattendu.");return unique(data[kind],id);}
  if(kind==="extraDocuments"){if(parentId||!extraIds.includes(id))fail("Document inconnu.");return row(row(row(data.contact)?.extraDocuments)?.[id]);}
  const nested=nestedArrays[kind];
  if(nested){if(!parentId)fail("parentId requis.");return unique(unique(data[nested.root],parentId)?.[nested.child],id);}
  const parent=parentArrays[kind];
  if(parent){if(parentId)fail("parentId inattendu.");return unique(row(data[parent.root])?.[parent.child],id);}
  return fail("Type Work inconnu.");
}
function replaceRow(data:Row,target:Target,next:Row|null):Row {
  const {kind,id,parentId}=target;
  const replace=(value:unknown)=>{if(!Array.isArray(value))fail("Collection Work invalide.");return value.flatMap(r=>row(r)?.id===id?(next?[next]:[]):[r]);};
  if(singletons.has(kind)){if(!next)fail("Suppression interdite.");return {...data,[kind]:next};}
  if(arrays.has(kind)){if(!Array.isArray(data[kind]))fail("Collection Work invalide.");return {...data,[kind]:getRow(data,target)?replace(data[kind]):next?[...(data[kind] as unknown[]),next]:data[kind]};}
  if(kind==="extraDocuments"){
    const contact=row(data.contact)!;
    return {...data,contact:{...contact,extraDocuments:{...row(contact.extraDocuments),[id!]:next}}};
  }
  const nested=nestedArrays[kind];
  if(nested)return {...data,[nested.root]:(data[nested.root] as unknown[]).map(r=>row(r)?.id===parentId?{...row(r),[nested.child]:replace(row(r)?.[nested.child])}:r)};
  const parent=parentArrays[kind];
  if(parent){const root=row(data[parent.root])!;return {...data,[parent.root]:{...root,[parent.child]:replace(root[parent.child])}};}
  return fail("Type Work inconnu.");
}
function targets(data:Row,kind:Kind):Target[]{
  if(singletons.has(kind))return row(data[kind])?[{kind}]:[];
  if(arrays.has(kind))return list(data[kind]).filter(r=>typeof r.id==="string").map(r=>({kind,id:r.id as string}));
  if(kind==="extraDocuments")return extraIds.filter(id=>row(row(row(data.contact)?.extraDocuments)?.[id])).map(id=>({kind,id}));
  const nested=nestedArrays[kind];
  if(nested)return list(data[nested.root]).filter(r=>typeof r.id==="string").flatMap(r=>list(r[nested.child]).filter(c=>typeof c.id==="string").map(c=>({kind,id:c.id as string,parentId:r.id as string})));
  const parent=parentArrays[kind];
  return parent?list(row(data[parent.root])?.[parent.child]).filter(r=>typeof r.id==="string").map(r=>({kind,id:r.id as string})):[];
}
const asData=(data:StoredContent["data"])=>data as unknown as Row;
function translationMap(value:unknown):Row {
  if(typeof value==="string")return {fr:value};
  if(value===undefined||value===null)return {};
  const obj=row(value);
  if(!obj||Object.entries(obj).some(([k,v])=>!locales.includes(k as typeof locales[number])||typeof v!=="string"))fail("Format de traduction inconnu.");
  return obj;
}
type Review={source:string;text:string};
type Reviews=Record<string,Review>;
const targetKey=(target:Target)=>hash(target);
function reviewsFor(stored:WorkStored,target:Target):Reviews{return stored.workEditorialReviews?.[targetKey(target)]??{};}
function updateReviews(target:Target,before:Reviews,after:Row,changes:z.infer<typeof workChange>[]):Reviews{
  const result={...before};
  for(const {field,locale} of changes){
    if(locale==="fr")continue;
    const value=translationMap(after[field]);
    result[field+":"+locale]={source:hash(value.fr??""),text:hash(value[locale]??"")};
  }
  return result;
}
function sourceState(target:Target,value:Row,reviews:Reviews={}){
  return Object.fromEntries(localizedFields[target.kind].map(field=>{
    const v=translationMap(value[field]);
    const sourceSha256=hash(v.fr??"");
    const missing=locales.filter(loc=>typeof v[loc]!=="string"||!(v[loc] as string).trim());
    const states=Object.fromEntries(locales.map(loc=>{
      const reviewed=reviews[field+":"+loc];
      const status=missing.includes(loc)?"missing":loc==="fr"?"source":!reviewed||reviewed.text!==hash(v[loc])?"unreviewed":reviewed.source!==sourceSha256?"outdated":"reviewed";
      return [loc,status];
    }));
    return [field,{translations:v,missing,sourceSha256,states}];
  }));
}
function protectedStructure(text:string){
  const values:string[]=[];
  type Node=ReturnType<typeof parseDocument>["children"][number];
  const walk=(n:Node)=>{
    if(!("name" in n))return;
    if(n.name==="a"&&n.attribs?.href)values.push("link:"+n.attribs.href);
    if(n.name==="img"&&n.attribs?.src)values.push("image:"+n.attribs.src);
    if(n.name==="li"||n.name==="ul"||n.name==="ol")values.push("list:"+n.name);
    if("children" in n)n.children.forEach(walk);
  };
  parseDocument(text).children.forEach(walk);
  for(const match of text.matchAll(/\[\[(?:MEDIA|NOTE):[^\]]+\]\]/g))values.push(match[0]);
  return values.sort();
}
function edit(target:Target,before:Row,changes:z.infer<typeof workChange>[]):Row{
  const next={...before};const seen=new Set<string>();
  for(const {field,locale,text} of changes){
    if(!localizedFields[target.kind].includes(field))fail("Champ non éditable : "+field);
    const key=field+":"+locale;if(seen.has(key))fail("Modification en double : "+key);seen.add(key);
    if(!text.trim())fail("Un texte vide ne peut pas écraser une traduction.");
    validateRichText(text);
    next[field]={...translationMap(next[field]),[locale]:text};
  }
  for(const {field,locale,text} of changes){
    if(locale==="fr")continue;
    const source=translationMap(next[field]).fr;
    if(typeof source!=="string")continue;
    const expected=protectedStructure(source);
    if(expected.length){
      const actual=protectedStructure(text);
      for(const token of expected){const i=actual.indexOf(token);if(i<0)fail("Conserver les liens, images, marqueurs et listes du texte français : "+field);actual.splice(i,1);}
    }
  }
  return next;
}

function detailsEdit(target:Target,before:Row,details:z.infer<typeof workDetails>={}):Row{
  const next={...before};
  for(const [field,value] of Object.entries(details)){
    if(value===undefined)continue;
    if(!detailFields[target.kind]?.includes(field))fail("Champ technique non éditable : "+field);
    if(["photo","image","fallbackImageUrl","src","cvUrl","url"].includes(field)&&typeof value==="string"){
      const origin=process.env.R2_PUBLIC_URL?new URL(process.env.R2_PUBLIC_URL).origin:"https://media.patrickroziel.com";
      const u=new URL(value);
      if(u.origin!==origin)fail("Importer d’abord le média dans R2 avec editorial_import_file ou editorial_import_url.");
    }
    if(field==="videoUrl"&&typeof value==="string"){
      const u=new URL(value);const origin=process.env.R2_PUBLIC_URL?new URL(process.env.R2_PUBLIC_URL).origin:"https://media.patrickroziel.com";
      if(u.origin!==origin&&!["youtube.com","www.youtube.com","youtu.be","x.com","www.x.com","twitter.com","www.twitter.com"].includes(u.hostname))fail("Source vidéo non autorisée.");
    }
    if(typeof value==="string"&&["alt","credit","license","year","emoji"].includes(field))validateRichText(value);
    if(Array.isArray(value)){
      for(const item of value)if(/[<>]/.test(item))fail("Les tags doivent être du texte simple.");
      if(new Set(value.map(v=>v.trim().toLowerCase())).size!==value.length)fail("Tags en double.");
    }
    next[field]=value;
  }
  if(target.kind==="experiences"&&typeof next.startDate==="string"&&typeof next.endDate==="string"&&next.endDate<next.startDate)fail("Dates incohérentes.");
  return next;
}
function createRow(target:Target,input:z.infer<typeof workCreate>):Row{
  const defaults:Partial<Record<Kind,Row>>={
    experiences:{media:[],technologies:[],endDate:null},projects:{mediaType:"image",image:null,videoUrl:null,tags:[]},
    skills:{image:null,icons:[]},education:{media:[]},languages:{videoType:"none",videoUrl:null,icons:[],outlines:[]},featureVideos:{videoType:"none",videoUrl:null}
  };
  const required:Partial<Record<Kind,string[]>>={
    experiences:["company","role","description","startDate"],projects:["title","description"],
    skills:["name"],education:["degree","school","year"],languages:["name","level"],featureVideos:["title"]
  };
  const result=detailsEdit(target,edit(target,{id:input.id,...defaults[target.kind]},input.changes),input.details);
  for(const field of required[target.kind]??[]){
    const value=result[field];
    if(typeof value==="string"? !value.trim():typeof row(value)?.fr!=="string"||!(row(value)!.fr as string).trim())fail("Champ français ou structurel requis : "+field);
  }
  return result;
}

type Plan={id:string;clientId:string;expiresAt:number;target:Target;beforeVersion:string;after:Row|null;contentSha256:string;beforeReviews:Reviews;afterReviews:Reviews;restore?:boolean};
type Backup={target:Target;before:Row|null;snapshot:WorkStored;afterVersion:string;beforeReviews:Reviews};
type Receipt={requestHash:string;target:Target;version:string;backupId:string;revision:number};
type WorkStored=StoredContent & {workEditorialReceipts?:Record<string,Receipt>;workEditorialReviews?:Record<string,Reviews>};
export class WorkEditorialService {
  constructor(private store:EditorialStore,private canWrite:()=>void=()=>{},private invalidate:()=>void=()=>{}){}
  private async current(){
    const current=await this.store.read<WorkStored>("portfolio");
    if(!current||!Number.isSafeInteger(current.value.revision)||!row(current.value.data))throw new EditorialError("storage_unavailable","Document R2 Work indisponible ; aucun snapshot de secours.",503);
    return current;
  }
  async list(p:Principal,args:{kind?:Kind;query?:string;offset:number;limit:number}){
    requireScope(p,"editorial:read");
    const {value}=await this.current();const data=asData(value.data);
    const query=(args.query??"").trim().toLocaleLowerCase("fr");
    const all=(args.kind?[args.kind]:workKinds).flatMap(kind=>targets(data,kind)).map(target=>{
      const item=getRow(data,target)!;return {target,version:hash(item),fields:sourceState(target,item,reviewsFor(value,target))};
    }).filter(item=>!query||stableJson(item).toLocaleLowerCase("fr").includes(query));
    return {revision:value.revision,total:all.length,nextOffset:args.offset+args.limit<all.length?args.offset+args.limit:null,items:all.slice(args.offset,args.offset+args.limit)};
  }
  async get(p:Principal,raw:Target){
    requireScope(p,"editorial:read");const target=workTarget.parse(raw);
    const {value}=await this.current();const item=getRow(asData(value.data),target);
    if(!item)throw new EditorialError("not_found","Élément Work introuvable.",404);
    return {target,revision:value.revision,version:hash(item),item,fields:sourceState(target,item,reviewsFor(value,target))};
  }
  private authorize(p:Principal){requireScope(p,"editorial:write");requireScope(p,"editorial:publish");this.canWrite();}
  private async plan(p:Principal,target:Target,before:Row|null,after:Row|null,beforeReviews:Reviews,afterReviews:Reviews,restore=false){
    const id=randomUUID();const plan:Plan={id,clientId:p.clientId,expiresAt:Date.now()+3600000,target,beforeVersion:hash(before),after,contentSha256:hash({target,after,afterReviews}),beforeReviews,afterReviews,restore};
    await this.store.write("editorial-work-plan-"+id,plan,null);
    return {planId:id,target,contentSha256:plan.contentSha256,beforeVersion:plan.beforeVersion,afterVersion:hash(after),changedFields:[...new Set([...Object.keys(before??{}),...Object.keys(after??{})])].filter(k=>stableJson(after?.[k])!==stableJson(before?.[k]))};
  }
  async prepare(p:Principal,raw:z.infer<typeof workPrepare>){
    this.authorize(p);const input=workPrepare.parse(raw);
    const {value}=await this.current();const before=getRow(asData(value.data),input.target);
    if(!before||hash(before)!==input.expectedVersion)throw new EditorialError("version_conflict","Relire la version Work actuelle.",409);
    if(!input.changes.length&&!Object.keys(input.details??{}).length)fail("Aucun changement demandé.");
    const after=detailsEdit(input.target,edit(input.target,before,input.changes),input.details);
    const beforeReviews=reviewsFor(value,input.target);
    const afterReviews=updateReviews(input.target,beforeReviews,after,input.changes);
    if(stableJson(before)===stableJson(after)&&stableJson(beforeReviews)===stableJson(afterReviews))fail("Aucun changement effectif.");
    return this.plan(p,input.target,before,after,beforeReviews,afterReviews);
  }
  async prepareCreate(p:Principal,raw:z.infer<typeof workCreate>){
    this.authorize(p);const input=workCreate.parse(raw);const target:Target={kind:input.kind,id:input.id};
    const current=await this.current();const data=asData(current.value.data);
    if(!Array.isArray(data[target.kind]))fail("Collection Work indisponible.");
    if(getRow(data,target))throw new EditorialError("already_exists","Cet identifiant existe déjà.",409);
    const after=createRow(target,input);
    const identity=(r:Row)=>{const copy={...r};delete copy.id;return stableJson(copy);};
    if(list(data[target.kind]).some(r=>identity(r)===identity(after)))throw new EditorialError("duplicate","Élément identique déjà présent.",409);
    return this.plan(p,target,null,after,{},updateReviews(target,{},after,input.changes));
  }
  async commit(p:Principal,raw:z.infer<typeof workCommit>){
    this.authorize(p);const args=workCommit.parse(raw);
    const key=sha256(p.clientId+":"+args.requestId),requestHash=hash(args);
    const current=await this.current();const old=current.value.workEditorialReceipts?.[key];
    if(old){
      if(old.requestHash!==requestHash)throw new EditorialError("idempotency_conflict","requestId déjà utilisé.",409);
      return {...old,replayed:true,storageVerified:hash(getRow(asData(current.value.data),old.target))===old.version};
    }
    const plan=(await this.store.read<Plan>("editorial-work-plan-"+args.planId))?.value;
    if(!plan||plan.clientId!==p.clientId||plan.expiresAt<Date.now())throw new EditorialError("plan_expired","Plan expiré ou non autorisé.",409);
    if(plan.restore)requireScope(p,"editorial:restore");
    if(plan.contentSha256!==args.contentSha256||hash({target:plan.target,after:plan.after,afterReviews:plan.afterReviews})!==args.contentSha256)throw new EditorialError("text_integrity","Empreinte invalide.",409);
    const before=getRow(asData(current.value.data),plan.target);
    if(hash(before)!==plan.beforeVersion||stableJson(reviewsFor(current.value,plan.target))!==stableJson(plan.beforeReviews))throw new EditorialError("version_conflict","Élément Work modifié depuis la préparation.",409);
    const backupId=randomUUID();
    await this.store.write("editorial-work-backup-"+backupId,{target:plan.target,before,snapshot:current.value,afterVersion:hash(plan.after),beforeReviews:plan.beforeReviews} satisfies Backup,null);
    const receipt:Receipt={requestHash,target:plan.target,version:hash(plan.after),backupId,revision:current.value.revision+1};
    const data=replaceRow(asData(current.value.data),plan.target,plan.after) as unknown as StoredContent["data"];
    const next:WorkStored={...current.value,data,revision:receipt.revision,savedAt:Date.now(),writeSeq:(current.value.writeSeq??0)+1,workEditorialReceipts:{...current.value.workEditorialReceipts,[key]:receipt},workEditorialReviews:{...current.value.workEditorialReviews,[targetKey(plan.target)]:plan.afterReviews}};
    await this.store.write("portfolio",next,current.etag);this.invalidate();
    const saved=await this.current();
    return {...receipt,replayed:false,storageVerified:hash(getRow(asData(saved.value.data),plan.target))===receipt.version};
  }
  async prepareRestore(p:Principal,args:{backupId:string;expectedVersion:string}){
    this.authorize(p);requireScope(p,"editorial:restore");
    const backup=(await this.store.read<Backup>("editorial-work-backup-"+z.string().uuid().parse(args.backupId)))?.value;
    if(!backup)throw new EditorialError("not_found","Sauvegarde Work introuvable.",404);
    const current=await this.current();const before=getRow(asData(current.value.data),backup.target);
    if(hash(before)!==args.expectedVersion)throw new EditorialError("version_conflict","Relire l’élément Work actuel.",409);
    return this.plan(p,backup.target,before,backup.before,reviewsFor(current.value,backup.target),backup.beforeReviews,true);
  }
  async verify(p:Principal,args:{target:Target;expectedVersion:string},readPublic:()=>Promise<unknown>){
    requireScope(p,"editorial:read");const current=await this.current();const saved={version:hash(getRow(asData(current.value.data),args.target))};
    let publicVerified=false;
    try{const data=row(await readPublic());publicVerified=!!data&&hash(getRow(data,args.target))===args.expectedVersion;}catch{/* Report separately. */}
    return {target:args.target,storageVerified:saved.version===args.expectedVersion,publicVerified,renderedPageVerified:false,verified:false, instruction:"Contrôle des données uniquement ; vérifier le rendu public dans les éditions concernées."};
  }
}
