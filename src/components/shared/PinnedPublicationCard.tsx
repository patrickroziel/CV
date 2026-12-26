"use client";
import Link from "@/components/i18n/EditionLink";

export function PinnedPublicationCard({href,title,subtitle,imageUrl,onEdit,tone="notes"}:{
  href:string;title:string;subtitle?:string;imageUrl?:string|null;onEdit?:()=>void;tone?:"notes"|"air";
}) {
  return <Link href={href} onClick={event=>{if(onEdit){event.preventDefault();onEdit();}}}
    className={`flex min-w-0 flex-col items-stretch gap-2 rounded-2xl border p-2 shadow-xl backdrop-blur-xl transition sm:flex-row sm:items-center sm:gap-3 ${tone==="notes"?"border-white/10 bg-[rgba(3,16,20,0.72)] hover:border-cyan-100/25":"border-white/15 bg-white/[0.06] hover:border-sky-100/30"}`}>
    <span className="relative h-16 w-full shrink-0 overflow-hidden rounded-xl bg-black/40 sm:h-14 sm:w-24">
      {imageUrl ? <img src={imageUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : null}
    </span>
    <span className="flex min-h-0 min-w-0 flex-1 flex-col">
      <span className="entry-title entry-title--card entry-title--plain line-clamp-2 break-words !text-sm sm:!text-base">{title}</span>
      {subtitle ? <span className="entry-subtitle entry-subtitle--mini line-clamp-2 break-words">{subtitle}</span> : null}
    </span>
  </Link>;
}
