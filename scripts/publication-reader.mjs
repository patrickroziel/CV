// Separate renderer for approved V2 snapshots. Uses the frozen release styles.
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
 const links=langs.map(l=>'<a hreflang="'+l+'" href="'+row.alternates[l]+'"'+(l===lang?' aria-current="page"':'')+'>'+l.toUpperCase()+'</a>').join(" ");
 const cover=row.cover?'<img class="w-full" src="'+esc(row.cover)+'" alt="">':"";
 const body=row.html.slice(9,-10).replace(/^<h2>([^<]*)<\/h2>/,'<h1 class="entry-title max-w-full break-words">$1</h1>');
 const content=`<!doctype html><html lang="${lang}" class="dark" data-universe="${row.section==="scope"?"air":"medias"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | Patrick Roziel</title><link rel="canonical" href="${canonical}">${alternates}<meta name="description" content="${esc(row.summary)}"><meta property="og:title" content="${title}"><meta property="og:url" content="${canonical}"><meta property="og:type" content="article">${row.cover?'<meta property="og:image" content="'+host+esc(row.cover)+'">':""}${css}</head>
<body class="_0HKHhq_variable _8Li5zG_variable min-h-screen bg-zinc-950 text-zinc-50 antialiased"><header class="editorial-header no-print fixed inset-x-0 top-0 z-40 border-b border-cyan-100/10 bg-[#031014]/55 backdrop-blur-2xl"><div class="site-header-bar mx-auto max-w-[1180px] px-2 sm:px-8"><div class="editorial-primary-row"><nav class="inline-flex shrink-0 items-center rounded-full border border-cyan-300/20 bg-cyan-100/[0.05] p-0.5">${nav}</nav></div></div></header>
<main class="article-reader-page no-print relative z-10 min-h-screen pt-24 sm:pt-28"><div class="mx-auto min-w-0 max-w-3xl px-3 sm:px-6"><nav class="chapter-language-switch inline-flex">${links}</nav><article data-section-tone="${row.section==="scope"?"air":"notes"}" class="mt-0 min-w-0 overflow-visible rounded-[1.75rem] border border-white/10 bg-[rgba(3,16,20,0.72)] shadow-2xl backdrop-blur-2xl sm:rounded-[2rem]">${cover}<div class="rich-html rich-lh p-4 sm:p-6">${body}</div></article></div></main></body></html>`;
 return new Response(head?null:content,{headers:{"content-type":"text/html; charset=utf-8","content-language":lang,"cache-control":"private, no-store","x-content-type-options":"nosniff","referrer-policy":"strict-origin-when-cross-origin","content-security-policy":"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; style-src 'self'; font-src 'self'; img-src 'self' https://media.patrickroziel.com https://i.scdn.co https://encrypted-tbn0.gstatic.com https://assets.nicematin.com https://www.clashmusic.com; media-src 'self' https://media.patrickroziel.com"}});
}
