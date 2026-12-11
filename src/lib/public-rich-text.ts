import { parseDocument } from "htmlparser2";
import { hostLabel, safeHref, safeImageSrc } from "./safe-href";

type Node = ReturnType<typeof parseDocument>["children"][number];
const tags = new Set("b strong i em br p span div font u ul ol li blockquote h1 h2 h3 a img sup".split(" "));
const exclude = new Set(["script","style","iframe","svg","math","object","template"]);
const classes = /^(?:explanatory-note-call|rich-link-card(?:-(?:img|copy|eyebrow|host|category|title|desc|action))?|ghost-link-card|rich-gif|rich-lh(?:-[\d-]+)?|rich-spacing-(?:normal|compact|airy)|air-part-title)$/;
const color = /^(?:#[\da-f]{3,8}|[a-z]{1,20}|(?:rgba?|hsla?|lab|lch|oklab|oklch)\([\d\s.,%/+a-z-]+\))$/i;
const styleRules: Record<string,RegExp> = {
  color, "background-color":color, "font-size":/^(?:\d+(?:\.\d+)?(?:px|rem|em|%)|var\(--[\w-]+\)|(?:x-)?small|medium|(?:x-)?large)$/i,
  "line-height":/^(?:[\d.]{1,5}|var\(--rich-[\w-]+\))$/, "font-weight":/^(?:[1-9]00|normal|bold)$/i,
  "font-style":/^(?:normal|italic)$/i, "text-align":/^(?:left|right|center|justify)$/i,
  "text-decoration":/^(?:underline|none|line-through)$/i,
};
const escape = (s:string) => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");

type InternalCard = { title: string; subtitle: string; image: string };
type ResolveInternalCard = (href: string) => InternalCard | null | undefined;

// Standalone editorial references are identified structurally, not by their URL alone.
// A normal sentence containing a link, a footnote, or a heading is not a card.
const inlineFormatting = new Set(["b","strong","i","em","span","font","u"]);
const referencePrefix = /^(?:(?:related reading|read also|see also|further reading|recommended reading|read more|related article|à lire(?: aussi| également)?|a lire(?: aussi| egalement)?|voir aussi|lecture(?: complémentaire| associée)?|pour aller plus loin|lire aussi|czytaj też|zobacz też|lectura relacionada|leer también|véase también)\s*[:：–—-]?\s*)?$/iu;
function standaloneReference(nodes:Node[]) {
  let link: {href:string;label:string} | undefined;
  let before="", after="";
  function collectText(n:Node):string|null {
    if(n.type==="text") return n.data;
    if(n.type!=="tag" || !inlineFormatting.has(n.name)) return null;
    const parts=n.children.map(collectText);
    return parts.some(p=>p===null)?null:parts.join("");
  }
  function visit(n:Node):boolean {
    if(n.type==="text"){if(link)after+=n.data;else before+=n.data;return true;}
    if(n.type!=="tag")return n.type==="comment";
    if(n.name==="br"){if(link)after+=" ";else before+=" ";return true;}
    if(n.name==="a"){
      if(link || n.attribs.id || (n.attribs.class||"").includes("explanatory-note-call"))return false;
      const href=safeHref(n.attribs.href||"");
      if(!href || !/^(?:https?:\/\/|\/(?!\/))/i.test(href))return false;
      const parts=n.children.map(collectText);
      if(parts.some(p=>p===null))return false;
      const label=parts.join("").replace(/\s+/g," ").trim();
      if(!label)return false;
      link={href,label};return true;
    }
    return inlineFormatting.has(n.name) && n.children.every(visit);
  }
  if(!nodes.every(visit) || !link || !referencePrefix.test(before.replace(/\s+/g," ").trim()) || !/^[\s.!?。]*$/.test(after))return null;
  return link;
}

export function isStandaloneReference(nodes: Node[]) {
  return Boolean(standaloneReference(nodes));
}

function compactCard(href:string, card:InternalCard, internal:boolean) {
  const image=safeImageSrc(card.image);
  return '<blockquote class="rich-link-card '+(internal?"rich-link-card--internal":"rich-link-card--standalone")+'"><a href="'+escape(href)+'" aria-label="'+escape(card.title)+'">'+
    (image?'<img class="rich-link-card-img" src="'+escape(image)+'" alt="">':"")+
    '<span class="rich-link-card-copy"><span class="rich-link-card-title">'+escape(card.title)+'</span>'+
    (card.subtitle?'<span class="rich-link-card-desc">'+escape(card.subtitle)+'</span>':"")+
    '</span></a></blockquote>';
}

function renderStandalone(nodes:Node[], resolveInternalCard:ResolveInternalCard) {
  const ref=standaloneReference(nodes);
  if(!ref)return undefined;
  const card=resolveInternalCard(ref.href);
  if(card===null)return "";
  if(card) {
    // Preserve explicit, useful author annotations rather than replacing them with metadata.
    const annotation=ref.label.match(/\s+(\((?:including|notamment|dont|y compris|avec notamment|including in particular)\b[^()]+\))\s*$/iu)?.[1];
    return compactCard(ref.href,card,true)+(annotation?'<p><em>'+escape(annotation)+'</em></p>':"");
  }
  const domain=/^https?:\/\//i.test(ref.href)?hostLabel(ref.href):"";
  return compactCard(ref.href,{title:ref.label,subtitle:domain && !ref.label.includes(domain)?domain:"",image:""},false);
}

function render(node:Node, resolveInternalCard?: ResolveInternalCard, convertStandalone = true):string {
  if(node.type==="text")return escape(node.data);
  if(node.type!=="tag" || exclude.has(node.name))return "";
  if (resolveInternalCard && node.name === "blockquote" && (node.attribs.class || "").split(/\s+/).includes("rich-link-card")) {
    const anchor = node.children.find((child) => child.type === "tag" && child.name === "a");
    const href = anchor?.type === "tag" ? safeHref(anchor.attribs.href || "") : null;
    const card = href ? resolveInternalCard(href) : undefined;
    if (card === null) return "";
    if (card && href) return compactCard(href,card,true);
    // Saved external and ghost cards retain their original presentation.
    resolveInternalCard=undefined;
  }
  if(convertStandalone && resolveInternalCard && (node.name==="p" || node.name==="div")){
    const card=renderStandalone(node.children,resolveInternalCard);
    if(card!==undefined)return card;
  }
  let content=node.children.map(child => render(child, resolveInternalCard, convertStandalone)).join("");
  if(!tags.has(node.name))return content;
  const tag=node.name==="font"?"span":node.name;
  const a=node.attribs,attrs:Record<string,string>={};
  if(a.class)attrs.class=a.class.split(/\s+/).filter(c=>classes.test(c)).join(" ");
  const style:Record<string,string>={};
  for(const entry of (a.style||"").split(";")){
    const split=entry.indexOf(":");if(split<0)continue;
    const k=entry.slice(0,split).trim().toLowerCase(),v=entry.slice(split+1).trim();
    if(Object.hasOwn(styleRules,k) && styleRules[k].test(v))style[k]=v;
  }
  const intentional=a["data-rich-color"] || (node.name==="font"?a.color:"");
  if(intentional && color.test(intentional)){attrs["data-rich-color"]=intentional;style.color=intentional;}
  if(Object.keys(style).length)attrs.style=Object.entries(style).map(([k,v])=>k+":"+v).join(";");
  if(Number(a["data-rich-lh"])>=1 && Number(a["data-rich-lh"])<=2.5)attrs["data-rich-lh"]=String(Number(a["data-rich-lh"]));
  if(/^h[23]$/.test(tag) && /^part-[\w-]{1,160}$/.test(a.id||""))attrs.id=a.id;
  if(tag==="a" && /^ex-call-[a-f0-9-]{36}-[a-zA-Z0-9_-]{8,80}$/.test(a.id||"") && a.href==="#"+a.id.replace(/^ex-call-/,"ex-note-"))attrs.id=a.id;
  if(tag==="a" && a.href){const url=safeHref(a.href);if(url){attrs.href=url;if(a.target==="_blank"){attrs.target="_blank";attrs.rel="noopener noreferrer";}}}
  if(tag==="img"){const src=safeImageSrc(a.src||"");if(!src)return "";attrs.src=src;attrs.alt=(a.alt||"").slice(0,200);}
  const number = a["data-section-number"];
  if (/^h[23]$/.test(tag) && /^\d{2,}(?:\.\d+)?$/.test(number || "")) {
    attrs["data-section-number"] = number;
    // In a feed the publication title is h3; its excerpt lives two ranks deeper than in the reader.
    if (!attrs.id) attrs["aria-level"] = tag === "h2" ? "4" : "5";
    content = '<span class="section-badge" aria-hidden="true" translate="no">' + number +
      '</span><span class="section-label">' + content + '</span>';
  }
  const attributes=Object.entries(attrs).filter(([,v])=>v).map(([k,v])=>' '+k+'="'+escape(v)+'"').join("");
  return "<"+tag+attributes+">"+(tag==="br"||tag==="img"?"":content+"</"+tag+">");
}

/** Make the same safe, balanced markup before and after hydration. */
export function publicRichText(html:string, resolveInternalCard?: ResolveInternalCard, convertStandalone = true) {
  const nodes=parseDocument(html).children;
  if(convertStandalone && resolveInternalCard){
    const card=renderStandalone(nodes,resolveInternalCard);
    if(card!==undefined)return card;
  }
  return nodes.map(node => render(node, resolveInternalCard, convertStandalone)).join("");
}

export function plainRichText(html:string) {
  function text(n:Node):string {
    if(n.type==="text")return n.data;
    if(n.type!=="tag" || exclude.has(n.name))return "";
    const body=n.children.map(text).join("");
    if(n.name==="br")return "\n";
    if(n.name==="li")return "• "+body+"\n";
    return /^(p|div|h[1-6])$/.test(n.name)?body+"\n":body;
  }
  return parseDocument(html).children.map(text).join("").replaceAll("\u00a0"," ").replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").replace(/[ \t]{2,}/g," ").trim();
}
