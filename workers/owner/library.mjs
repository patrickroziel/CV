import {sha256} from "./crypto.mjs";
import {EditorialError} from "./config.mjs";
const prefix="patrick-roziel/sandbox/projection-v2/";
export const revision="b4cf53e9290f6b236a74762ba3812ac02e57d2d8fff892c2e0a25db3a9d5f50e";
const pin="d4e95033b14d71c89cfb9f7319ae4a934e03a5bd3451ddd0d132361d1d4e985d";
const check=v=>{if(!v)throw new EditorialError("source_unavailable","source",409)};
export function library(bucket){
 let pending;
 async function object(key,hash){
   const o=await bucket.get(prefix+key);
   check(o);
   const raw=await o.text();
   check(sha256(raw)===hash);
   return JSON.parse(raw);
 }
 async function entries(){
   const m=await (pending??=object("manifest-"+revision,pin));
   check(m.revision===revision);
   return m.entries;
 }
 async function list(titles=false){
   const e=await entries();
   const names=new Map();
   if(titles)for(const section of ["notes","scope"]){
     const key=e[section+"/index"];
     for(const row of await object(key,key))names.set(row.id,row.title?.fr??row.title?.en);
   }
   return Object.keys(e).filter(k=>/^(notes|scope)\/[a-f0-9-]{36}\/meta$/.test(k)).map(k=>{
     const [section,id]=k.split("/");
     return {id,section,title:names.get(id),languages:["fr","en","pl","es"].filter(l=>!!e[section+"/"+id+"/"+l])};
   });
 }
 async function read(id,lang){
   const row=(await list()).find(x=>x.id===id);
   check(row?.languages.includes(lang));
   const e=await entries(),path=row.section+"/"+id+"/",hash=e[path+lang];
   const [{meta,locales},edition]=await Promise.all([object(e[path+"meta"],e[path+"meta"]),object(hash,hash)]);
   check(meta.id===id&&meta.visible===true&&!meta.contentHidden&&locales.includes(lang));
   check(typeof edition.title==="string"&&typeof edition.description==="string");
   return {id,section:row.section,lang,hash,revision,edition,meta};
 }
 async function lights(lang,offset){
   check(["fr","en","pl","es"].includes(lang)&&Number.isSafeInteger(offset)&&offset>=0);
   const e=await entries();
   const part=n=>{const key=e["lights/"+lang+"/"+n];check(key);return object(key,key)};
   const {total,pageSize}=await part("index");
   check(pageSize===24&&Number.isInteger(total));
   if(offset>=total)return {total,items:[]};
   const page=Math.floor(offset/pageSize);
   const items=(await part(page)).slice(offset%pageSize);
   if(items.length<pageSize&&(page+1)*pageSize<total)items.push(...await part(page+1));
   return {total,items:items.slice(0,pageSize)};
 }
 // Never synthesize a source edition. Only draft editing may consult
 // the approved structural template when the manifest lacks a language.
 async function draft(id,lang){
   if(lang==="fr")return read(id,lang);
   check(["en","pl","es"].includes(lang));
   const row=(await list()).find(x=>x.id===id);
   check(row);
   if(row.languages.includes(lang))return read(id,lang);
   const fr=await read(id,"fr");
   return {...fr,lang,templateOnly:true};
 }
 return {list,read,lights,draft};
}
