import "server-only";
import type { SocialPost, Translatable } from "@/lib/types";
import { isTeaserPost } from "@/lib/post-publication";

function field(value?: Translatable) {
  return typeof value === "object" ? value?.pl?.trim() ?? "" : "";
}

// Opt in only after the author has approved a complete edition.
// Keep draft files outside the public portfolio, including navigation data.
export function approvedPolish(post?: SocialPost) {
  if (!post || post.category !== "Livre" || post.universe === "air" ||
      post.visible === false || post.contentHidden || isTeaserPost(post)) return;
  if (!process.env.MEMOIR_PL_APPROVED_IDS?.split(",").some(id => id.trim() === post.id)) return;
  const title = field(post.title);
  const body = field(post.description);
  if (!/^Rozdział \d+$/.test(title) || !field(post.subtitle) || !body) return;
  const notes = post.explanatoryNotes;
  if ((notes?.fr?.length ?? 0) !== (notes?.pl?.length ?? 0)) return;
  if (notes?.fr?.some(n => !notes.pl?.some(p => p.id === n.id && p.body.trim() && body.includes("[[NOTE:"+p.id+"]]")))) return;
  const media = post.inlineMedia ?? [];
  const source = typeof post.description === "string" ? post.description : post.description.fr ?? "";
  const ids = (s:string) => Array.from(s.matchAll(/\[\[MEDIA:([\w-]+)\]\]/g), m=>m[1]);
  const fr = ids(source), pl = ids(body);
  if (fr.length !== pl.length || pl.some((id,i)=>{
    const a=media.find(m=>m.id===fr[i]), b=media.find(m=>m.id===id);
    if (!a || !b || a.type!==b.type) return true;
    if (a.type==="image" && b.type==="image") return a.url!==b.url || b.locale!=="pl" || (!!a.caption && !b.caption);
    return id!==fr[i];
  })) return;
  return {post,title};
}
