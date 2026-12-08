"use client";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { RichHtml } from "@/components/shared/RichHtml";
import { orderedNotes, noteCallTarget, noteTarget } from "@/lib/explanatory-notes";
import { safeHref } from "@/lib/safe-href";
import type { SocialPost } from "@/lib/types";

const labels = {
  fr: ["Notes explicatives", "Revenir au texte", "Source officielle"],
  en: ["Explanatory notes", "Back to the text", "Official source"],
  pl: ["Przypisy objaśniające", "Wróć do tekstu", "Oficjalne źródło"],
  es: ["Notas explicativas", "Volver al texto", "Fuente oficial"],
} as const;

export function ExplanatoryNotes({post, body}: {post:SocialPost;body:string}) {
  const {locale} = usePortfolio();
  if (post.contentHidden || post.category === "Livre") return null;
  const notes = orderedNotes(body, post.explanatoryNotes?.[locale] ?? []);
  if (!notes.length) return null;
  const [title, back, source] = labels[locale];
  return <section className="explanatory-notes mt-4 rounded-2xl border px-5 py-5 sm:px-8" aria-label={title}>
    <h2 className="explanatory-notes-title mb-3 text-sm font-semibold tracking-wide">{title}</h2>
    <ol className="grid list-none gap-2.5 p-0 text-[13px] leading-relaxed">
      {notes.map((note,index) => <li id={noteTarget(post.id,note.id)} key={note.id} className="explanatory-note-row grid grid-cols-[1.25rem_1fr] gap-2 rounded-lg px-2 py-1.5">
        <span aria-hidden="true">{index+1}.</span><div className="min-w-0">
          <RichHtml html={note.body} className="explanatory-note-text" />
          {note.sourceUrl && safeHref(note.sourceUrl) && <a className="explanatory-note-source inline-flex items-center gap-1" href={note.sourceUrl} target="_blank" rel="noopener noreferrer">{source} <ExternalLink aria-hidden="true" className="h-3 w-3"/></a>}
          <a className="explanatory-note-back ml-3 inline-flex items-center gap-1" href={`#${noteCallTarget(post.id,note.id)}`} aria-label={`${back} ${index+1}`}><ArrowLeft aria-hidden="true" className="h-3 w-3"/>{back}</a>
        </div>
      </li>)}
    </ol>
  </section>;
}
