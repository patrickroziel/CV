import { parseDocument } from "htmlparser2";
import { textKey } from "@/lib/editions/text";
import { internalPublicationRef } from "@/lib/internal-publication";
import { getL } from "@/lib/i18n-content";
import type { EditorialCard, InlinePostMedia, PortfolioData, SocialPost } from "@/lib/types";

export const PILOT_ID = "a153e75c-7cbb-4b54-986a-019762821b8a";
const verified = {
  "lily-ref-alcool": {kind:"internal", section:"notes", targetId:"bc9127c0-6e8f-42b9-a45d-b14a7c3c0e18"},
  "lily-ref-psychiatrie": {kind:"internal", section:"air", targetId:"147fbf0c-69d4-431c-bec9-9e72657eff86"},
  "lily-ref-six-semaines": {kind:"internal", section:"notes", targetId:"a72662ce-bb0e-4e8d-a5a7-e38b3f84dd72"},
} satisfies Record<string,EditorialCard>;
const fourth: EditorialCard = {kind:"internal",section:"notes",targetId:"61c5f1bc-9d77-4ac4-83d9-ff3bb1d30003"};
const fourthId = "lily-ref-aller-bien";
type Node = ReturnType<typeof parseDocument>["children"][number];
function links(node: Node): string[] {
  if (node.type !== "tag") return [];
  return [...(node.name==="a" && node.attribs.href ? [node.attribs.href] : []), ...node.children.flatMap(links)];
}
function matches(href: string, card: EditorialCard) {
  const ref = internalPublicationRef(href);
  return ref?.kind === card.section && ref.id === card.targetId;
}
function replaceFourth(html: string): string | null {
  const candidates: {start:number;end:number}[] = [];
  function visit(node: Node) {
    if (node.type !== "tag") return;
    if (node.name === "blockquote" && (node.attribs.class ?? "").split(/\s+/).includes("rich-link-card")) {
      const urls = links(node);
      if (urls.length===1 && matches(urls[0],fourth) && node.startIndex!=null && node.endIndex!=null) {
        candidates.push({start:node.startIndex,end:node.endIndex+1});
      }
      return;
    }
    node.children.forEach(visit);
  }
  parseDocument(html,{withStartIndices:true,withEndIndices:true}).children.forEach(visit);
  if (candidates.length!==1) return null;
  const {start,end}=candidates[0];
  return html.slice(0,start)+"<p>[[MEDIA:"+fourthId+"]]</p>"+html.slice(end);
}
function structured(id:string,card:EditorialCard):InlinePostMedia {
  return {id,type:"text",title:"",body:"",card};
}
/** Read-only, fail-closed migration of the four manually verified pilot references.
 * Existing marker IDs and all bytes outside the one explicit HTML card remain unchanged.
 * This is not a production storage migration. */
export function migrateEditorialCardPilot(post:SocialPost, posts:SocialPost[]):SocialPost {
  if(post.id!==PILOT_ID || post.visible===false || post.contentHidden || typeof post.description==="string")return post;
  const source=post.description;
  const media=post.inlineMedia??[];
  if(media.some(m=>m.id===fourthId) || media.length>=50)return post;
  const cards=[...Object.values(verified),fourth];
  if(cards.some(c=>!posts.some(p=>p.id===c.targetId && p.visible!==false && (p.universe??"notes")===c.section)))return post;
  const locales=Object.entries(source).filter((entry):entry is [string,string]=>typeof entry[1]==="string" && Boolean(entry[1]));
  if(!source.fr || !source.en)return post;
  for(const [id,card] of Object.entries(verified)){
    const found=media.filter(m=>m.id===id);
    const item=found[0];
    if(found.length!==1 || item.type!=="text" || item.card)return post;
    const urls=parseDocument(item.body).children.flatMap(links);
    if(urls.length!==1 || !matches(urls[0],card))return post;
    if(locales.some(([,html])=>html.split("[[MEDIA:"+id+"]] ").length>2 || html.split("[[MEDIA:"+id+"]]").length!==2))return post;
  }
  const description={...source};
  for(const [locale,html] of locales){
    if(html.includes("[[MEDIA:"+fourthId+"]]"))return post;
    const converted=replaceFourth(html);
    if(!converted)return post;
    Object.assign(description,{[locale]:converted});
  }
  const inlineMedia=media.map(item=>{
    const card=verified[item.id as keyof typeof verified];
    return card ? structured(item.id,card):item;
  });
  inlineMedia.push(structured(fourthId,fourth));
  const englishSources={...post.englishSources};
  if(englishSources.description===textKey(getL(source,"fr")))englishSources.description=textKey(getL(description,"fr"));
  return {...post,description,inlineMedia,englishSources};
}
export function projectEditorialCardPilot(data:PortfolioData):PortfolioData {
  return {...data,socialPosts:data.socialPosts.map(post=>migrateEditorialCardPilot(post,data.socialPosts))};
}
