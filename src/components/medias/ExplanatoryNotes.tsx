"use client";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { CornerUpLeft, ExternalLink } from "lucide-react";
import { RichHtml } from "@/components/shared/RichHtml";
import { orderedNotes, noteCallTarget, noteTarget, notesForDisplayedBody } from "@/lib/explanatory-notes";
import { safeHref } from "@/lib/safe-href";
import type { SocialPost } from "@/lib/types";

const labels = {
  fr: ["Notes explicatives", "Revenir au texte", "Source officielle"],
  en: ["Explanatory notes", "Return to text", "Official source"],
  pl: ["Przypisy objaśniające", "Wróć do tekstu", "Oficjalne źródło"],
  es: ["Notas explicativas", "Volver al texto", "Fuente oficial"],
} as const;

export function ExplanatoryNotes({polish=false,post, body}: {polish?:boolean;post:SocialPost;body:string}) {
  const {locale: siteLocale} = usePortfolio();
  const locale = polish ? "pl" : siteLocale;
  if (post.contentHidden) return null;
  const notes = orderedNotes(body, notesForDisplayedBody(post, body, locale));
  if (!notes.length) return null;
  const [title, back, source] = labels[locale];
  return <section className="explanatory-notes mx-3 mt-6 border-t px-1 pb-3 pt-5 sm:mx-8 sm:px-0 sm:pt-6" aria-label={title}>
    <h2 className="explanatory-notes-title mb-3 text-sm font-medium">{title}</h2>
    <ol className="grid list-none gap-3 p-0 text-[14px] leading-relaxed">
      {notes.map((note,index) => <li id={noteTarget(post.id,note.id)} key={note.id} className="explanatory-note-row grid grid-cols-[1.25rem_1fr] gap-2 rounded-lg py-1.5">
        <span aria-hidden="true">{index+1}.</span><div className="min-w-0">
          <RichHtml html={note.body} className="explanatory-note-text" />
          {note.sourceUrl && safeHref(note.sourceUrl) && <a className="explanatory-note-source mt-2 inline-flex items-center gap-1" href={note.sourceUrl} target="_blank" rel="noopener noreferrer">{source} <ExternalLink aria-hidden="true" className="h-3 w-3"/></a>}
          <a className="explanatory-note-back mt-2 flex w-fit items-center gap-1" href={`#${noteCallTarget(post.id,note.id)}`} aria-label={`${back} ${index+1}`}><CornerUpLeft aria-hidden="true" className="h-3.5 w-3.5"/>{back}</a>
        </div>
      </li>)}
    </ol>
  </section>;
}
