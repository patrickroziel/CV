import type { SocialPost } from "./types";

export type ExplanatoryNotes = NonNullable<SocialPost["explanatoryNotes"]>;
export type ExplanatoryNote = NonNullable<ExplanatoryNotes["fr"]>[number];
export type NoteLocale = keyof ExplanatoryNotes;
export const NOTE_ID = /^[a-zA-Z0-9_-]{8,80}$/;
export const NOTE_MARKER = /\[\[NOTE:([a-zA-Z0-9_-]{8,80})\]\]/g;
export const noteMarker = (id: string) => `[[NOTE:${id}]]`;
export const noteTarget = (postId: string, id: string) => `ex-note-${postId}-${id}`;
export const noteCallTarget = (postId: string, id: string) => `ex-call-${postId}-${id}`;

/** Use the notes of the actual displayed edition, including untranslated fallback copy.
 * A partial excerpt may use the preferred edition's notes only when its calls match.
 */
export function notesForDisplayedBody(post: Pick<SocialPost,"description"|"explanatoryNotes">, body: string, preferred: NoteLocale): readonly ExplanatoryNote[] {
  const locales = [preferred, ...(["fr","en","pl","es"] as const).filter(locale => locale !== preferred)];
  const description: Partial<Record<NoteLocale,string>> = typeof post.description === "string" ? {fr:post.description} : post.description;
  const exact = locales.find(locale => description?.[locale] === body);
  if (exact) return post.explanatoryNotes?.[exact] ?? [];
  const ids = [...body.matchAll(NOTE_MARKER)].map(match=>match[1]);
  if (!ids.length) return [];
  for (const locale of locales) {
    const notes = post.explanatoryNotes?.[locale] ?? [];
    if (ids.every(id=>notes.some(note=>note.id===id))) return notes;
  }
  return post.explanatoryNotes?.[preferred] ?? [];
}

export function withNoteCalls(body: string, notes: readonly ExplanatoryNote[], postId: string) {
  const numbers = new Map(orderedNotes(body, notes).map((note, i) => [note.id, i + 1]));
  return body.replace(NOTE_MARKER, (marker, id: string) => {
    const number = numbers.get(id);
    if (!number) return marker;
    return `<sup><a class="explanatory-note-call" id="${noteCallTarget(postId,id)}" href="#${noteTarget(postId,id)}" aria-label="Note ${number}">${number}</a></sup>`;
  });
}

export function orderedNotes(body: string, notes: readonly ExplanatoryNote[]) {
  const byId = new Map(notes.map(note => [note.id, note]));
  const seen = new Set<string>();
  const ordered: ExplanatoryNote[] = [];
  for (const match of body.matchAll(NOTE_MARKER)) {
    const note = byId.get(match[1]);
    if (note && !seen.has(note.id)) { ordered.push(note); seen.add(note.id); }
  }
  return ordered;
}

export function validateExplanatoryNotes(post: SocialPost, published = post.visible && !post.contentHidden) {
  if (!post.explanatoryNotes && !Object.values(typeof post.description === "string" ? {fr:post.description} : post.description).some(body=>typeof body==="string" && NOTE_MARKER.test(body))) return;
  NOTE_MARKER.lastIndex=0;
  for (const locale of ["fr","en","pl","es"] as const) {
    const notes=post.explanatoryNotes?.[locale]??[];
    if (!["fr", "en", "pl", "es"].includes(locale) || !Array.isArray(notes) || notes.length > 100) throw new Error("Langue ou nombre de notes invalide.");
    const ids = new Set<string>();
    for (const note of notes) {
      if (!note || !NOTE_ID.test(note.id) || ids.has(note.id) || typeof note.body !== "string" || !note.body.trim() || note.body.length > 5000) throw new Error("Identifiant ou texte de note invalide.");
      ids.add(note.id);
      if (note.sourceUrl) {
        try { const url = new URL(note.sourceUrl); if (url.protocol !== "https:" || url.username || url.password || note.sourceUrl.length > 2048) throw new Error(); }
        catch { throw new Error("La source de la note exige une URL HTTPS valide."); }
      }
    }
    const description = typeof post.description === "string" ? (locale === "fr" ? post.description : "") : post.description[locale] ?? "";
    const markers = [...description.matchAll(NOTE_MARKER)].map(match => match[1]);
    if (published && (markers.length !== notes.length || markers.some(id => !ids.has(id)) || new Set(markers).size !== notes.length)) {
      throw new Error(`Les notes ${locale} et leurs appels doivent correspondre exactement avant publication.`);
    }
  }
}

/** One-time, exact migration of the author's already published English note.
 * Returns the original object unchanged if the content no longer matches. */
export function migrateReferenceExplanatoryNote(post: SocialPost): SocialPost {
  if(post.id!=="a3d8d406-d256-4ad0-88d5-74e37a3f51a1" || post.explanatoryNotes?.en?.length || typeof post.description==="string" || !post.description.en)return post;
  const marker=noteMarker("note_rupture_conventionnelle");
  const originalCall="(rupture conventionnelle)¹";
  const legacyEnd="\n<h3>Explanatory note</h3>\n<p>¹ <em>Rupture conventionnelle</em> — A French procedure allowing an employer and an employee on an open-ended employment contract to agree to end that contract, subject to statutory safeguards and official approval or authorization, as applicable.</p>";
  const english=post.description.en;
  if(!english.endsWith(legacyEnd) || english.split(originalCall).length!==2 || english.includes(marker))return post;
  const noteBody=legacyEnd.slice(legacyEnd.indexOf("<em>"),-4);
  return {...post,description:{...post.description,en:english.slice(0,-legacyEnd.length).replace(originalCall,`(rupture conventionnelle)${marker}`)},explanatoryNotes:{...post.explanatoryNotes,en:[{id:"note_rupture_conventionnelle",body:noteBody}]}};
}
