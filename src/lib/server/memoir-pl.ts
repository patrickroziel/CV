import { polishMemoirIds } from "@/lib/notes-label";
import "server-only";
import type { SocialPost, Translatable } from "@/lib/types";
import { isTeaserPost } from "@/lib/post-publication";

import { GetObjectCommand } from "@aws-sdk/client-s3";
import { r2Client, r2Config } from "./json-blob";
import { unstable_cache } from "next/cache";
import {createHash} from "node:crypto";
const editions:Record<string,string> = {
  "4d8afaca-a15f-4dd7-b5b8-61f4dcda3447": "b0451f92d91c9080733171c8971e4b8ebc92454776118363d638ce491c233b6f",
  "b68c0fb8-7587-4590-b273-6e8dde141bdd": "b7329714223ab6e524916ade0890d714085bbb36ab460e0ef5ca75dc43aaa610",
  "bd82da90-a940-4a0b-ae6e-9203b124b6fd": "7f63839ae6378d137be498aa72ae39f91646a2f31b026517e6792081f67dd65d",
  "876e4e10-b8a7-4eaf-9d6c-3f9f0b20b36c": "a2509a807f8679db893e83ea922b1df06fe543121a74c263cc0a22c181e8cf75",
  "fc80bdec-655d-423d-928d-33c674cab38e": "0f74bb5e0eba6b8c5cacdef65e4c4c1baa79e934bf8d5ac70c3b3401dbad51fd",
  "5248200a-a477-48cf-8fed-475fa4f04bce": "a54381cee9eca7c4a783027aba4ecb58ef512834defff35be5064f6151d3d231"
};
const readEdition=unstable_cache(async(id:string, digest:string)=>{
  const key="patrick-roziel/social/memoir-pl-v560-"+id+".json";
  const config=r2Config();
  const valid=(raw?:string)=>!!raw && createHash("sha256").update(raw).digest("hex")===digest;
  if(config){
    try {
      const result=await r2Client(config).send(new GetObjectCommand({Bucket:config.bucket,Key:key}));
      const data=await result.Body?.transformToString();
      if(data && valid(data)) return data;
    } catch { /* preview deployments may lack the shared media bucket */ }
  }
  const response=await fetch("https://media.patrickroziel.com/"+key,{cache:"no-store"});
  const data=await response.text();
  if(!response.ok || !valid(data)) throw new Error("Memoir PL: missing edition "+id+" HTTP "+response.status);
  return data;
},["memoir-polish-r2-v2"],{revalidate:3600});
async function supplement(post: SocialPost): Promise<SocialPost> {
  const id=post.id;
  if (!editions[id] || field(post.description)) return post;
  const data=JSON.parse(await readEdition(id,editions[id]));
  if(data.id!==id)return post;
  const local=(v:Translatable|undefined,pl:string)=>({...typeof v==="string"?{fr:v}:v,pl});
  return {...post,title:local(post.title,data.title),subtitle:local(post.subtitle,data.subtitle),
    description:local(post.description,data.description),noticeIntro:local(post.noticeIntro,data.noticeIntro),
    inlineMedia:[...post.inlineMedia??[],...data.inlineMedia],
    explanatoryNotes:{...post.explanatoryNotes,pl:data.explanatoryNotes}};
}

function field(value?: Translatable) {
  return typeof value === "object" ? value?.pl?.trim() ?? "" : "";
}

// Opt in only after the author has approved a complete edition.
// Keep draft files outside the public portfolio, including navigation data.
export async function approvedPolish(post?: SocialPost) {
  if (!post || post.category !== "Livre" || post.universe === "air" ||
      post.visible === false || post.contentHidden || isTeaserPost(post)) return;
  if (!polishMemoirIds.includes(post.id)) return;
  try {post=await supplement(post)} catch {console.error("Memoir PL: edition unavailable",post.id);return;}
  const title = field(post.title);
  const body = field(post.description);
  if (post.id === "a06e5c7f-4234-4dcf-9e45-19e1f06b39a2" && title !== "Epilog") return;
  if (!/^(?:Rozdział \d+\.?|Przedmowa|Prolog|Epilog)$/.test(title) || !field(post.subtitle) || !body) return;
  const notes = post.explanatoryNotes;
  if (post.id === "e26e805d-ff72-4f82-a684-43da8a7f6df7") {
    // Additional Polish context notes must be complete and referenced exactly once.
    const calls = Array.from(body.matchAll(/\[\[NOTE:([\w-]+)\]\]/g), m => m[1]);
    const translated = notes?.pl ?? [];
    const originals = new Set(notes?.fr?.map(n => n.id));
    if (!originals.size || calls.length !== translated.length ||
        new Set(calls).size !== calls.length ||
        new Set(translated.map(n => n.id)).size !== translated.length ||
        translated.some(n => !n.body.trim() || !calls.includes(n.id) ||
          (!originals.has(n.id) && !n.id.startsWith("ch07-context-")))) return;
  } else if ((notes?.fr?.length ?? 0) !== (notes?.pl?.length ?? 0)) return;
  if (notes?.fr?.some(n => !notes.pl?.some(p => p.id === n.id && p.body.trim() && body.includes("[[NOTE:"+p.id+"]]")))) return;
  const media = post.inlineMedia ?? [];
  const source = typeof post.description === "string" ? post.description : post.description.fr ?? "";
  const ids = (s:string) => Array.from(s.matchAll(/\[\[MEDIA:([\w-]+)\]\]/g), m=>m[1]);
  const fr = ids(source), pl = ids(body);
  if (fr.length !== pl.length || pl.some((id,i)=>{
    const a=media.find(m=>m.id===fr[i]), b=media.find(m=>m.id===id);
    if (!a || !b || a.type!==b.type) return true;
    if (a.type === "image" && b.type === "image") {
      // Shared images may have a localized caption or a caption in the body.
      if (id === fr[i] && !b.locale && (!b.caption || field(b.caption))) return false;
      return a.url !== b.url || b.locale !== "pl" || (!!a.caption && !b.caption);
    }
    return id!==fr[i];
  })) return;
  return {post,title};
}
