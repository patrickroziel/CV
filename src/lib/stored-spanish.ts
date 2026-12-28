import type {SocialPost} from "./types";
export function storedSpanish(p:SocialPost){
 const field=(v:SocialPost["title"]|undefined)=>typeof v==="object"?v?.es?.trim():undefined;
 const fr=(v:SocialPost["title"]|undefined)=>typeof v==="string"?v:v?.fr;
 const title=field(p.title),body=field(p.description);
 if(p.visible!==true||p.contentHidden||!title||!body||body===fr(p.description)?.trim()||
   (fr(p.subtitle)?.trim()&&!field(p.subtitle))||
   [...body.matchAll(/\[\[NOTE:([^\]]+)\]\]/g)].some(m=>!p.explanatoryNotes?.es?.some(n=>n.id===m[1]))||
   [...body.matchAll(/\[\[MEDIA:([^\]]+)\]\]/g)].some(m=>!p.inlineMedia?.some(n=>n.id===m[1])))return null;
 return {title,body,subtitle:field(p.subtitle)};
}
export function spanishPreview(p:SocialPost):SocialPost{
 const es=storedSpanish(p);
 return es?{...p,title:es.title,description:es.body,subtitle:es.subtitle??p.subtitle}:p;
}
