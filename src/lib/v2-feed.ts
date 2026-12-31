import type { SocialPost } from "./types";
import { coercePostCategory } from "./post-taxonomy";

type Row = {id:string;lang:string;section:"notes"|"scope";path:string;title:string;subtitle?:string;
  rubricId?:SocialPost["rubricId"];workId?:string;summary?:string;category?:string;collection?:string;publishedAt:string;cover?:string;coverVideoUrl?:string;poster?:string;revision:number};
export type Part = {generation:string;items:Row[];lang:string;section:string;next:number|null};
export type Stream = {generation:string;posts:SocialPost[];links:Record<string,string>;next:number|null};
export const initialStream = ():Stream=>({generation:"",posts:[],links:{},next:0});

export function appendPart(state:Stream,part:Part,section:"notes"|"scope",lang:string,existing:Set<string>):Stream{
  if(part.lang!==lang||part.section!==section||!part.generation||part.items.length>24||state.next===null||
     (part.next!==null&&(part.items.length!==24||part.next!==state.next+1)))throw Error("Invalid page");
  if(state.generation&&part.generation!==state.generation)return initialStream();
  const links={...state.links},posts=state.posts.slice();
  const universe=section==="notes"?"notes":"air";
  for(const row of part.items){
    const prefix=(lang==="en"?"":"/"+lang)+"/"+section+"/";
    if(row.section!==section||row.lang!==lang||!/^[a-f0-9-]{36}$/.test(row.id)||existing.has(row.id)||
       !row.path.startsWith(prefix)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.path.slice(prefix.length))||
       !row.publishedAt||!Number.isFinite(Date.parse(row.publishedAt)))continue;
    const key="/"+universe+"/"+row.id;
    if(links[key])continue;
    if(row.cover&&row.cover!=="/api/publications/"+lang+"/"+row.id+"/"+row.revision+"/cover")continue;
    links[key]=row.path;
    posts.push({id:row.id,universe,title:row.title,subtitle:row.subtitle,articleSubtitle:row.subtitle,
      date:row.publishedAt.slice(0,10),category:coercePostCategory({universe,category:row.category,rubricId:row.rubricId}),rubricId:row.rubricId,workId:row.workId,
      collectionId:row.collection||null,visible:true,order:-100000+posts.length,tags:[],
      description:(row.summary||"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;"),
      fileKind:null,fileName:null,fileUrl:null,youtubeUrl:null,bookCoverUrl:row.cover||row.poster||null,
      coverVideoUrl:row.coverVideoUrl||null});
  }
  return {generation:part.generation,links,posts,next:part.next};
}
