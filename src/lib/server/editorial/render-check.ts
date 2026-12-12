import { parseDocument } from "htmlparser2";
import { articleBodyId } from "@/lib/article-parts";
import { plainRichText } from "@/lib/public-rich-text";
import { getNoteSharePhotos } from "@/lib/notes-preview-image";
import type { SocialPost } from "@/lib/types";

type Node={type:string;name?:string;data?:string;attribs?:Record<string,string>;children?:Node[]};
const textOf=(node:Node):string=>node.type==="text"?node.data??"":(node.children??[]).map(textOf).join(" ");
const normalized=(value:string)=>value.normalize("NFKC").replace(/\s+/g," ").trim().toLocaleLowerCase();
function walk(node:Node,visit:(item:Node)=>void){visit(node);for(const child of node.children??[])walk(child,visit);}

export type RenderCheck={
  title:boolean;
  body:boolean;
  headings:boolean;
  images:boolean;
  notes:boolean;
  verified:boolean;
};

/** Check the server-rendered article, not only its version stamp or HTTP status. */
export function checkRenderedArticle(html:string,post:SocialPost,locale:"fr"|"en"):RenderCheck{
  const document=parseDocument(html) as unknown as Node;
  const nodes:Node[]=[];walk(document,node=>nodes.push(node));
  const bodyId=articleBodyId(post.universe==="air"?"air":"notes",post.id);
  const body=nodes.find(node=>node.attribs?.id===bodyId);
  const article=nodes.find(node=>node.type==="tag"&&node.name==="article"&&(node.attribs?.class??"").includes("air-article")) ?? body;
  const bodyText=body?textOf(body):"";
  const fullText=nodes.filter(node=>node.type==="tag"&&node.name==="h1").map(textOf).join(" ");
  const expectedTitle=typeof post.title==="string"?post.title:post.title?.[locale]??post.title?.fr??"";
  const description=typeof post.description==="string"?post.description:post.description?.[locale]??post.description?.fr??"";
  const source=parseDocument(description) as unknown as Node;
  let firstParagraph="";
  walk(source,node=>{if(!firstParagraph&&node.type==="tag"&&node.name==="p")firstParagraph=textOf(node);});
  const expectedText=normalized(firstParagraph).slice(0,100);
  const title=Boolean(expectedTitle.trim()&&normalized(fullText).includes(normalized(expectedTitle)));
  const bodyComplete=Boolean(expectedText.length>=10&&normalized(bodyText).includes(expectedText));
  const headingNames:string[]=[];
  walk(source,node=>{if(node.type==="tag"&&/^h[23]$/.test(node.name??"")){const label=normalized(textOf(node));if(label)headingNames.push(label);}});
  const headings=headingNames.every(name=>normalized(bodyText).includes(name));
  const expectedImages=(post.inlineMedia??[]).reduce((count,item)=>{
    if("locale" in item&&item.locale&&item.locale!==locale)return count;
    if(item.type==="image")return count+1;
    if(item.type==="carousel")return count+item.items.filter(media=>media.type==="image"&&(!media.locale||media.locale===locale)).length;
    return count;
  },0);
  let actualImages=0;
  if(article)walk(article,node=>{if(node.type==="tag"&&node.name==="img")actualImages++;});
  const expectedCover=post.coverSource!=="wip"&&(Boolean(post.coverVideoUrl)||getNoteSharePhotos(post,locale).length>0)?1:0;
  const images=actualImages>=expectedImages+expectedCover;
  const referenced=new Set([...description.matchAll(/\[\[NOTE:([a-zA-Z0-9_-]{8,80})\]\]/g)].map(match=>match[1]));
  const expectedNotes=(post.explanatoryNotes?.[locale]??[]).filter(note=>referenced.has(note.id));
  const noteSection=nodes.find(node=>node.type==="tag"&&node.name==="section"&&(node.attribs?.class??"").split(/\s+/).includes("explanatory-notes"));
  const noteText=noteSection?textOf(noteSection):"";
  const notes=expectedNotes.every(note=>{
    const snippet=normalized(plainRichText(note.body)).slice(0,40);
    return Boolean(snippet&&normalized(noteText).includes(snippet));
  })&&(!expectedNotes.length||Boolean(noteSection));
  return{title,body:bodyComplete,headings,images,notes,verified:title&&bodyComplete&&headings&&images&&notes};
}
