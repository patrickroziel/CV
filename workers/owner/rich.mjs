// Never insert raw source HTML, attributes, or URLs in the owner preview.
const allowed=new Set("h1 h2 h3 h4 h5 h6 p br hr div blockquote span strong b i em u s del small sub sup code pre ul ol li a figure figcaption img table thead tbody tr th td".split(" "));
const text=s=>String(s??"").replace(/&(?!(?:amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[a-f0-9]{1,6});)/gi,"&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const attr=(s,k)=>s.match(new RegExp("\\s"+k+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')","i"))?.slice(1).find(x=>x!=null);
const localized=(s,lang)=>typeof s==="string"?s:s?.[lang]??"";
const site="https://patrickroziel.com";
export function embedUrl(m){
 if(!["instagram","vimeo"].includes(m.type))return "";
 try{
   const u=new URL(m.url);
   if(u.protocol!=="https:"||u.port||u.username||u.password)return "";
   const ig=u.pathname.match(/^\/(p|reel|tv)\/([A-Za-z0-9_-]{1,60})\/?$/);
   const v=u.pathname.match(/^\/(?:video\/)?([0-9]{1,15})\/?$/);
   if(m.type==="instagram"&&["instagram.com","www.instagram.com"].includes(u.hostname)&&ig)return "https://www.instagram.com/"+ig[1]+"/"+ig[2]+"/embed/";
   if(m.type==="vimeo"&&["vimeo.com","www.vimeo.com","player.vimeo.com"].includes(u.hostname)&&v)return "https://player.vimeo.com/video/"+v[1]+"?dnt=1";
 }catch{}
 return "";
}
function target(value,image=false){
 if(typeof value!=="string"||!value||/[\x00-\x1f\\]/.test(value))return "";
 try{
   const u=new URL(value.replaceAll("&amp;","&"),site);
   if(u.protocol!=="https:"||u.username||u.password||u.port)return "";
   if(image){
     if(u.origin===site&&!u.search&&!u.hash&&/^\/api\/publications\/fr\/[a-f0-9-]{36}\/asset\/[\w-]{43}$/.test(u.pathname))return u.href;
     // Frozen pages used an alias. Resolve only the exact path on the site.
   // Keep the same protected HTTP endpoint, never translate into an R2 key.
   if(u.origin===site&&!u.search&&!u.hash&&/^\/sandbox-media00000000000\/api\/editorial\/assets\/[a-f0-9-]{36}\/[\w.-]{1,160}$/.test(u.pathname))
     return site+u.pathname.slice("/sandbox-media00000000000".length);
   if(u.origin===site&&/^\/api\/editorial\/assets\/[a-f0-9-]{36}\/[\w.-]{1,160}$/.test(u.pathname))return site+u.pathname;
     if(u.hostname==="encrypted-tbn0.gstatic.com"&&u.pathname==="/images"&&/^tbn:[\w-]+$/.test(u.searchParams.get("q")||""))return text(u.href);
     if(u.hostname==="assets.nicematin.com"&&u.pathname.startsWith("/articles/"))return text(u.origin+u.pathname);
     if(u.hostname==="i.scdn.co"&&/^\/image\/[a-f0-9]{40}$/i.test(u.pathname))return u.origin+u.pathname;
     if(u.hostname==="www.clashmusic.com"&&u.pathname.startsWith("/wp-content/uploads/"))return text(u.origin+u.pathname);
     if(u.origin!=="https://media.patrickroziel.com"||!u.pathname.startsWith("/patrick-roziel/"))return "";
   }
   return text(u.href);
 }catch{return ""}
}
const link=(url,label)=>target(url)?'<a rel="noopener noreferrer" target="_blank" href="'+target(url)+'">'+text(label)+'</a>':text(label);
export function renderRich(src,working){
 const {lang,meta={},edition}=src;
 const notes=new Map((working?.explanatoryNotes||(src.templateOnly?[]:edition.explanatoryNotes)||[]).map(n=>[n.id,n]));
 const media=new Map((meta.inlineMedia||[]).map(m=>[m.id,m]));
 const seen=new Map(),stats={sections:0,images:0,notes:0,media:0,unsupported:0,unresolved:0};
 const absent=()=>{stats.unresolved++;return "<mark>Référence indisponible</mark>"};
 const image=(url,alt)=>{
   const href=target(url,true);
   if(!href)return absent();
   stats.images++;
   return '<img loading="lazy" referrerpolicy="no-referrer" src="'+href+'" alt="'+text(alt)+'">';
 };
 function visual(m,caption){
   const embed=embedUrl(m);
   if(embed)return '<figure><iframe loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-presentation" allowfullscreen title="'+text(caption||m.type)+'" src="'+embed+'"></iframe><figcaption>'+link(m.url,caption||m.type)+'</figcaption></figure>';
   if(m.type==="image")return image(m.url,caption);
   if(m.type==="video"){
     const src=target(m.url,true),poster=target(m.posterUrl,true);
     if(src)return '<video controls preload="none" src="'+src+'"'+(poster?' poster="'+poster+'"':"")+'></video>';
   }
   if(target(m.url))return link(m.url,caption||m.type);
   return absent();
 }
 function marker(kind,id){
   if(kind==="NOTE"){
     if(!notes.has(id))return absent();
     if(!seen.has(id))seen.set(id,++stats.notes);
     const n=seen.get(id);
     return '<sup><a href="#note-'+n+'">'+n+'</a></sup>';
   }
   const m=media.get(id);
   if(!m)return absent();
   stats.media++;
   const caption=localized(m.caption,lang)||localized(m.title,lang);
   if(m.type==="carousel"&&Array.isArray(m.items))return "<figure>"+m.items.map(item=>visual(item,localized(item.caption,lang))).join("")+"<figcaption>"+text(caption)+"</figcaption></figure>";
   if(m.type==="text")return "<blockquote>"+text(caption)+"<br>"+markup(localized(m.body,lang),false)+"</blockquote>";
   return visual(m,caption);
 }
 function markup(raw,markers,refsOnly=false){
   const parts=[];
   for(const token of String(raw??"").split(/(<[^<>]{1,4096}>|\[\[(?:NOTE|MEDIA):[\w-]{1,150}\]\])/g)){
     const ref=markers&&token.match(/^\[\[(NOTE|MEDIA):([\w-]+)\]\]$/);
     if(ref){parts.push(refsOnly?token:marker(ref[1],ref[2]));continue}
     const tag=token.match(/^<(\/?)([a-z][a-z0-9]*)(?:\s[^<>]*)?\/?>(?![\s\S])/i);
     if(!tag){parts.push(text(token));continue}
     const name=tag[2].toLowerCase();
     if(!allowed.has(name)){stats.unsupported++;continue}
     if(tag[1]){if(!["img","br","hr"].includes(name))parts.push("</"+name+">");continue}
     if(name==="img"){parts.push(image(attr(token,"src"),attr(token,"alt")));continue}
     if(name==="a"){
       const href=target(attr(token,"href"));
       parts.push(href?'<a target="_blank" rel="noopener noreferrer" href="'+href+'">':"<a>");
       continue;
     }
     if(name==="h2")stats.sections++;
     parts.push("<"+name+">");
   }
   return parts.join("");
 }
 const cover=meta.bookCoverUrl&&!working?.cover?image(meta.bookCoverUrl,""):"";
 const body=markup(working?.body??edition.description,true);
 const footnotes=[...seen].map(([id,n])=>{
   const note=notes.get(id);
   return '<li id="note-'+n+'">'+markup(note.body,false)+(note.sourceUrl?" "+link(note.sourceUrl,"Source"):"")+"</li>";
 }).join("");
 const html="<article>"+cover+"<h2>"+text(working?.title??edition.title)+"</h2><p>"+text(working?.subtitle??(src.templateOnly?"":edition.subtitle))+"</p>"+body+(footnotes?"<ol>"+footnotes+"</ol>":"")+"</article>";
 // Retain the checked markers for the original public React components.
 function readerFields(){
   const readerBody=markup(working?.body??edition.description,true,true);
   const readerNotes=[...seen.keys()].map(id=>{
     const n=notes.get(id);
     return {id,body:markup(n.body,false),...(target(n.sourceUrl)?{sourceUrl:n.sourceUrl}:{})};
   });
   const readerMedia=[...media.values()].map(m=>({
     id:m.id,type:m.type,...(embedUrl(m)?{embed:embedUrl(m)}:{}),caption:localized(m.caption,lang),
     ...(m.type==="text"?{body:markup(localized(m.body,lang),false)}:{}),
     ...(target(m.url)?{url:m.url}:{}),...(target(m.posterUrl,true)?{posterUrl:m.posterUrl}:{})
   }));
   return {readerBody,readerNotes,readerMedia};
 }
 return {html,stats,readerFields};
}
