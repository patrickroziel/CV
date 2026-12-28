"use client";
import { ChevronDown, List } from "lucide-react";
import Link from "@/components/i18n/EditionLink";

export type PublicationIndexEntry = { id:string; title:string };

export function PublicationIndexToolbar({entries, label, route, tone, selectionKey}: {
  entries:PublicationIndexEntry[]; label:string; route:"/notes"|"/air"; tone:"notes"|"air"; selectionKey:string;
}) {
  return <div className="notes-mobile-toolbar publication-index-toolbar">
    {entries.length>0 && <details key={selectionKey} className="notes-mobile-index card-section-index" data-section-tone={tone}>
      <summary><span><List size={14} aria-hidden /></span>{label} ({entries.length})<ChevronDown size={14} aria-hidden /></summary>
      <nav aria-label={label} className="max-h-64 overflow-y-auto overscroll-contain">
        {entries.map(({id,title})=><Link key={id} href={route+"/"+id} prefetch={false} className="block rounded-md px-2 py-1.5 text-sm leading-snug text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-200">{title}</Link>)}
      </nav>
    </details>}
    <div data-site-tools-slot className="site-tools-slot notes-feed-tools-slot" />
  </div>;
}
