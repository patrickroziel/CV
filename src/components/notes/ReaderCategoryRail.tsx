"use client";

import { useEffect, useState } from "react";
import { BookOpen, UserRound, Music, PenLine, Sparkles, Eye, Library, Compass, Network, Film, Tv, Music2 } from "lucide-react";
import Link, { useEditionLanguage } from "@/components/i18n/EditionLink";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { DockReactions, DockShare } from "@/components/medias/PostActions";
import { PostEditButton } from "@/components/medias/PostEditButton";
import { notesLabel, polishMemoirIds } from "@/lib/notes-label";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { compareBookChapters } from "@/lib/book-order";
import { scopeRubrics, scopeRubricOf, scopeViewPath, scopeCopy } from "@/lib/scope";
import type { SocialPost } from "@/lib/types";

const notes = [
  ["Livre", BookOpen], ["Réflexion humaine", UserRound], ["Musique", Music],
  ["Essais", PenLine], ["Spiritualité", Sparkles], ["Symbolisme", Eye], ["Fictions", Library],
] as const;
const scopeIcons = {experiences:Compass,"power-influence":Network,films:Film,series:Tv,"music-videos":Music2};

export function ReaderCategoryRail({post, seedPosts = [], universe, polish = false, title}: {post:SocialPost;seedPosts?:SocialPost[];universe:"notes"|"air";polish?:boolean;title:string}) {
  const ui = useEditionCopy();
  const language = useEditionLanguage();
  const {data, l, editMode, isHydrated} = usePortfolio();
  const [desktop, setDesktop] = useState(false);
  const [hovered, setHovered] = useState<string|null>(null);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1200px) and (min-height: 521px)");
    const sync = () => setDesktop(media.matches);
    sync();
    media.addEventListener("change",sync);
    return () => media.removeEventListener("change",sync);
  }, []);
  if (!desktop) return null;
  const source = !isHydrated && seedPosts.length ? seedPosts : (data.socialPosts ?? []);
  const posts = source.filter(p => (p.universe === "air") === (universe === "air") && (editMode || p.visible !== false));
  const active = universe === "notes" ? coercePostCategory(post) : scopeRubricOf(post);
  const categories = universe === "notes"
    ? notes.map(([id,Icon]) => ({id,Icon,label:ui(notesLabel(id,polish?"pl":language)),href:"/notes?category="+encodeURIComponent(id)}))
    : scopeRubrics.map(id=>({id,Icon:scopeIcons[id],label:scopeCopy[language==="fr"?"fr":"en"][id],href:scopeViewPath({rubric:id})}));
  const route = universe === "notes" ? "/notes" : "/air";
  return <aside className="reader-category-rail no-print">
    <nav className="universe-rail space-y-0.5" aria-label={ui("Catégories")}>
      {categories.map(({id,Icon,label,href}) => {
        const entries = posts.filter(p => (universe==="notes"?coercePostCategory(p):scopeRubricOf(p))===id);
        if(id==="Livre") entries.sort(compareBookChapters);
        else entries.sort((a,b)=>l(a.title).localeCompare(l(b.title),language==="en-US"?"en":"fr",{numeric:true,sensitivity:"base"}));
        const items = polish && id==="Livre" ? polishMemoirIds.map((id,i)=>({id,label:i===0?"Przedmowa":i===1?"Prolog":"Rozdział "+(i-2),href:"/pl/notes/"+id})) :
          entries.map(p=>({id:p.id,label:ui(l(p.title).trim()||"Sans titre"),href:route+"/"+p.id}));
        const expanded = (hovered ?? active)===id;
        return <div key={id} onMouseEnter={()=>setHovered(id)} onMouseLeave={()=>setHovered(null)}
          onFocus={()=>setHovered(id)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setHovered(null);}}>
          <Link href={href} prefetch={false} aria-current={active===id?"true":undefined} className={`flex min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-xs transition-colors ${active===id?"bg-white/15 text-white":"text-white/70 hover:bg-white/10 hover:text-white"}`}>
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden/><span className="min-w-0 flex-1 break-words">{label}</span><span className="text-[10px] text-white/40">{items.length}</span>
          </Link>
          {expanded && items.length>0 && <div className="ml-2 max-h-[34vh] overflow-y-auto overscroll-contain border-l border-cyan-100/15 pl-1.5 py-1">
            {items.map(item=><Link key={item.id} href={item.href} prefetch={false} aria-current={item.id===post.id?"page":undefined} className={`block rounded-md px-1.5 py-1.5 text-[11px] leading-snug break-words ${item.id===post.id?"bg-white/10 text-cyan-100 font-semibold":"text-white/65 hover:bg-white/10 hover:text-white"}`}>{item.label}</Link>)}
          </div>}
        </div>;
      })}
    </nav>
    <div className="reader-rail-actions" role="group" aria-label={ui("Réactions à la publication")}>
      <DockReactions postId={post.id}/>
      <DockShare postId={post.id} sharePath={route} title={ui(title)}/>
      <PostEditButton post={post} universe={universe} className="dock-icon text-[0px] [&_svg]:h-3.5 [&_svg]:w-3.5"/>
    </div>
  </aside>;
}
