// Input: publicPortfolio output ONLY. Never expose raw modules via public HTTP.
import { collectLightCards } from "../src/lib/lights";
import { getL } from "../src/lib/i18n-content";
import { LOCALES, type Locale } from "../src/i18n/locales";
import type { PortfolioData, SocialPost } from "../src/lib/types";
import { createHash } from "node:crypto";

export const prefix = "patrick-roziel/sandbox/projection-v2/";
export const digest = (json:string) => createHash("sha256").update(json).digest("hex");
export const pageSize = 24;
const valid = (item:unknown) => {
  const x = item as Record<string,unknown>;
  return x && x.visible !== false && !x.private && !x.draft && !x.contentHidden &&
    (!x.status || x.status === "published");
};

export function cards(data:PortfolioData, locale:Locale) {
  return collectLightCards({
    posts:data.socialPosts.filter(p=>p.visible===true && valid(p)),
    projects:data.projects.filter(valid),
    notes:(data.lightNotes??[]).filter(n=>n.visible===true && valid(n)),
    showreel:valid(data.mainShowreel)?data.mainShowreel:null,
    features:(data.featureVideos??[]).filter(valid),
    titleOf:(value,fallback)=>getL(value,locale).trim()||fallback
  });
}

const fields = ["title","subtitle","description","explanatoryNotes"] as const;
export function modules(data:PortfolioData) {
  const out = new Map<string,string>();
  function put(key:string,value:unknown) {
    if(out.has(key))throw Error("Duplicate "+key);
    out.set(key,JSON.stringify(value));
  }
  const {socialPosts,lightNotes,projects,featureVideos,mainShowreel,profile,skills,experiences,education,...shared}=data;
  put("common",shared);
  put("work",{projects,featureVideos,mainShowreel,profile,skills,experiences,education});
  put("lights/own",lightNotes??[]);
  const order:string[]=[];
  const lists:{notes:unknown[],scope:unknown[]}={notes:[],scope:[]};
  for(const post of socialPosts){
    if(post.visible!==true || !valid(post)) continue;
    if(!/^[a-zA-Z0-9_-]+$/.test(post.id)) throw Error("Invalid id");
    const section=post.universe==="air"?"scope":"notes";
    const key=section+"/"+post.id;
    order.push(key);
    const meta:Record<string,unknown>={...post};
    const locales:Locale[]=[];
    for(const lang of LOCALES){
      const part:Record<string,unknown>={};
      for(const field of fields){
        const value=post[field];
        if(value && typeof value==="object" && !Array.isArray(value) && Object.hasOwn(value,lang)){
          part[field]=(value as Record<string,unknown>)[lang];
          const rest={...(meta[field] as Record<string,unknown>)};
          delete rest[lang];
          meta[field]=rest;
        }
      }
      if(Object.keys(part).length){put(key+"/"+lang,part);locales.push(lang)}
    }
    put(key+"/meta",{meta,locales});
    const {id,title,subtitle,date,category,pinned,order:position,chapterOrder,seo,rubricId,collectionId,workId}=post;
    lists[section].push({id,title,subtitle,date,category,pinned,order:position,chapterOrder,seo,rubricId,collectionId,workId,locales});
  }
  put("order",order);
  for(const section of ["notes","scope"] as const) put(section+"/index",lists[section]);
  for(const lang of LOCALES){
    const list=cards(data,lang);
    const counts:Record<string,number>={};
    for(const item of list) counts[item.kind]=(counts[item.kind]??0)+1;
    const root="lights/"+lang+"/";
    put(root+"index",{total:list.length,counts,pageSize});
    for(let i=0;i<list.length;i+=pageSize) put(root+i/pageSize,list.slice(i,i+pageSize));
  }
  return out;
}

export function restore(files:Map<string,string>):PortfolioData {
  const get=(key:string)=>JSON.parse(files.get(key)!);
  const socialPosts=get("order").map((key:string):SocialPost=>{
    const {meta,locales}=get(key+"/meta");
    for(const locale of locales)for(const [field,value] of Object.entries(get(key+"/"+locale)))meta[field][locale]=value;
    return meta;
  });
  return {...get("common"),...get("work"),lightNotes:get("lights/own"),socialPosts};
}
