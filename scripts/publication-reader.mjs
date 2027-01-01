import {original} from "./original-reader.mjs";
// Keep a readable, indexed HTML fallback until the original components mount.
import {safe} from "./publication-catalog.mjs";
const host="https://patrickroziel.com";
const esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const css=["13ds8b5uju3g1","0t0i7v0uw4t3a","24vqpgm0ovknj"].map(x=>'<link rel="stylesheet" href="/_next/static/chunks/'+x+'.css">').join("");
const langs=["fr","en","pl","es"];
export function reader(row,lang,url,head=false){
 if(!safe(row,lang)||row.path!==url.pathname||!row.html?.startsWith("<article>")||!row.html.endsWith("</article>"))throw Error("Incomplete fragment");
 const title=esc(row.title),canonical=host+row.path;
 const nav=["Notes","Scope","Work","Lights"].map(label=>{
   const name=label.toLowerCase(),path=(lang==="fr"?"/fr":"")+"/"+name+(lang==="pl"||lang==="es"?"?lang="+lang:"");
   return '<a class="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold tracking-wide transition sm:gap-1.5 sm:px-3 sm:text-xs" href="'+path+'">'+label+'</a>';
 }).join("");
 const alternates=langs.map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+host+row.alternates[l]+'">').join("");
 const names={fr:"Français",en:"English",pl:"Polski",es:"Español"};
 const links=langs.map(l=>{
   const style=l===lang?"bg-cyan-100/15 font-semibold text-cyan-50":"hover:bg-white/10 hover:text-cyan-50";
   return '<a hreflang="'+l+'" lang="'+l+'" aria-label="'+names[l]+'" title="'+names[l]+'" class="rounded-full px-2 py-1 transition-colors focus-visible:outline focus-visible:outline-cyan-200 '+style+'" href="'+row.alternates[l]+'"'+(l===lang?' aria-current="page"':'')+'>'+l.toUpperCase()+'</a>';
 }).join("");
 const editions='<nav aria-label="Français / English / Polski / Español" class="chapter-language-switch inline-flex max-w-full items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.03] p-0.5 text-[11px] text-cyan-100/70">'+links+'</nav>';
 if(row.cover&&row.cover!=="/api/publications/"+lang+"/"+row.id+"/"+row.revision+"/cover")throw Error("Invalid cover");
 const cover=row.cover?'<div class="overflow-hidden rounded-t-[1.7rem] sm:rounded-t-[1.95rem]"><div class="relative aspect-[3/2] w-full overflow-hidden bg-black/30 sm:aspect-[16/9] lg:aspect-[16/7] border-b border-white/10"><img class="absolute inset-0 h-full w-full object-cover object-center" src="'+esc(row.cover)+'" alt=""></div></div>':"";
 const fragment=row.html.slice(9,-10).match(/^<h2>([^<]*)<\/h2><p>([^<]*)<\/p>([\s\S]*)$/);
 if(!fragment)throw Error("Invalid title");
 const [,heading,subtitle,body]=fragment;
 const info='<div style="display:flex;align-items:center;justify-content:space-between;gap:6px"><span class="text-[11px] text-cyan-100/55" style="min-width:0;overflow-wrap:anywhere">'+esc(row.category||row.section)+'</span>'+editions+'</div>';
 const date='<time class="block mt-4 text-right text-[11px] text-cyan-100/55">'+esc(row.publishedAt.slice(0,10))+'</time>';
 const titleRow='<div class="chapter-title-row"><h1 class="entry-title max-w-full break-words">'+heading+'</h1></div>'+(subtitle?'<p class="entry-subtitle break-words">'+subtitle+'</p>':"");
 const articleBody='<div class="rich-html rich-lh whitespace-pre-line [&amp;_*]:[font-family:inherit] [&amp;_b]:font-bold [&amp;_strong]:font-bold [&amp;_i]:italic [&amp;_em]:italic [&amp;_ul]:my-1 [&amp;_ul]:list-disc [&amp;_ul]:pl-5 [&amp;_ol]:my-1 [&amp;_ol]:list-decimal [&amp;_ol]:pl-5 [&amp;_p]:m-0 [&amp;_p+p]:mt-1.5 [&amp;_li]:my-0 [&amp;_blockquote]:my-4 [&amp;_blockquote]:border-l-[3px] [&amp;_blockquote]:border-current/50 [&amp;_blockquote]:pl-4 [&amp;_blockquote]:italic article-ink notes-force-white book-reading-text min-w-0 max-w-full text-[15px] leading-7 text-white sm:text-base sm:leading-7 [&amp;_*]:max-w-full [&amp;_a]:break-all">'+body+'</div>';
 const social=row.card===("/api/publications/"+lang+"/"+row.id+"/"+row.revision+"/card")?row.card:null;
 const nonce=crypto.randomUUID();
 const content=`<!doctype html><html lang="${lang}" class="dark" data-universe="${row.section==="scope"?"air":"medias"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | Patrick Roziel</title><link rel="canonical" href="${canonical}">${alternates}<meta name="description" content="${esc(row.summary)}"><meta property="og:title" content="${title}"><meta property="og:url" content="${canonical}"><meta property="og:type" content="article">${social?'<meta property="og:image" content="'+host+social+'"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="'+host+social+'">':row.cover?'<meta property="og:image" content="'+host+esc(row.cover)+'">':""}${css}</head>
<body class="_0HKHhq_variable _8Li5zG_variable min-h-screen bg-zinc-950 text-zinc-50 antialiased"><header class="editorial-header no-print fixed inset-x-0 top-0 z-40 border-b border-cyan-100/10 bg-[#031014]/55 backdrop-blur-2xl"><div class="site-header-bar mx-auto max-w-[1180px] px-2 sm:px-8"><div class="editorial-primary-row"><nav class="inline-flex shrink-0 items-center rounded-full border border-cyan-300/20 bg-cyan-100/[0.05] p-0.5">${nav}</nav></div></div></header>
<main class="article-reader-page no-print relative z-10 min-h-screen pt-24 sm:pt-28"><div class="mx-auto min-w-0 max-w-3xl px-3 sm:px-6"><div class="explanatory-note-frame mt-6"><article data-section-tone="${row.section==="scope"?"air":"notes"}" class="mt-0 min-w-0 overflow-visible rounded-[1.75rem] border border-white/10 bg-[rgba(3,16,20,0.72)] shadow-2xl backdrop-blur-2xl sm:rounded-[2rem]">${cover}<div class="min-w-0 p-4 sm:p-8 md:p-10">${info}${titleRow}${articleBody}${date}</div></article></div></div></main>${original(row,body,nonce)}</body></html>`;
 return new Response(head?null:content,{headers:{"content-type":"text/html; charset=utf-8","x-publication-layout":"category-editions-v1","content-language":lang,"cache-control":"private, no-store","x-content-type-options":"nosniff","referrer-policy":"strict-origin-when-cross-origin","content-security-policy":"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; script-src 'self' 'nonce-"+nonce+"'; connect-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' https://patrickroziel.com https://media.patrickroziel.com https://i.scdn.co https://encrypted-tbn0.gstatic.com https://assets.nicematin.com https://www.clashmusic.com; frame-src https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com https://www.instagram.com; media-src 'self' https://media.patrickroziel.com"}});
}
