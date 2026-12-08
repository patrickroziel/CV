"use client";
import { useState } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { getL, setL, type LocalizedString } from "@/lib/i18n-content";
import { noteMarker, orderedNotes, type ExplanatoryNotes, type NoteLocale } from "@/lib/explanatory-notes";

const locales: NoteLocale[] = ["fr","en","pl","es"];
export function ExplanatoryNotesField({ notes, description, onNotes, onDescription, onInsertFrench, onInsertEnglish }: {
  notes: ExplanatoryNotes; description:LocalizedString;
  onNotes:(value:ExplanatoryNotes)=>void;onDescription:(value:LocalizedString)=>void;
  onInsertFrench:(value:{nonce:string;token:string})=>void;
  onInsertEnglish:(value:{nonce:string;token:string})=>void;
}) {
  const [locale,setLocale]=useState<NoteLocale>("fr");
  const [message,setMessage]=useState("");
  const list=notes[locale]??[];
  const body=locale==="fr" ? getL(description,"fr") : description[locale]??"";
  const ordered=orderedNotes(body,list);
  function update(next:typeof list){onNotes({...notes,[locale]:next});}
  function putBody(next:string){onDescription(setL(description,locale,next));}
  function add(){
    if(!body.trim()){setMessage(`Ajoute d’abord le texte ${locale.toUpperCase()} de l’article.`);return;}
    const id="note_"+crypto.randomUUID().replace(/-/g,"");
    update([...list,{id,body:""}]);
    const token={nonce:id,token:noteMarker(id)};
    if(locale==="fr")onInsertFrench(token);
    else if(locale==="en")onInsertEnglish(token);
    else putBody(body+`<sup>${token.token}</sup>`);
    setMessage("Complète la note, puis enregistre l’article.");
  }
  function remove(id:string){
    update(list.filter(note=>note.id!==id));
    putBody(body.replaceAll(noteMarker(id),""));
    setMessage("");
  }
  function move(id:string,direction:-1|1){
    const index=ordered.findIndex(note=>note.id===id);
    const neighbor=ordered[index+direction];
    if(!neighbor)return;
    const a=noteMarker(id),b=noteMarker(neighbor.id);
    putBody(body.replaceAll(a,"[[NOTE:swap]]").replaceAll(b,a).replaceAll("[[NOTE:swap]]",b));
    setMessage("Les appels ont été réorganisés dans le texte.");
  }
  return <section className="grid gap-3 rounded-2xl border border-cyan-200/20 bg-cyan-200/[0.035] p-4" aria-label="Notes explicatives">
    <div><h3 className="text-sm font-semibold text-cyan-50">Notes explicatives</h3><p className="mt-1 text-xs leading-5 text-zinc-400">Propres à chaque langue. L’appel est inséré dans le texte au dernier emplacement du curseur ; le numéro suit l’ordre des appels. Les chapitres du livre restent exclus.</p></div>
    <label className="grid max-w-48 gap-1 text-xs text-zinc-300">Langue de la note
      <select value={locale} onChange={e=>{setLocale(e.target.value as NoteLocale);setMessage("");}} className="h-9 rounded-lg border border-white/15 bg-slate-950 px-2 text-sm text-white">
        {locales.map(code=><option key={code} value={code}>{code.toUpperCase()}</option>)}
      </select>
    </label>
    {locale==="en" && !description.en && <p className="text-xs text-amber-100">Charge ou rédige la version anglaise dans « Relire et corriger » avant d’insérer son appel.</p>}
    {(locale==="pl"||locale==="es")&&<label className="grid gap-1 text-xs text-zinc-300">Texte de l’article ({locale.toUpperCase()})
      <textarea value={description[locale]??""} onChange={event=>putBody(event.target.value)} rows={7} className="rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-base text-white sm:text-sm" />
    </label>}
    {ordered.map((note,index)=><div key={note.id} className="grid gap-2 rounded-xl border border-white/10 bg-black/15 p-3">
      <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-cyan-50">{index+1} · {locale.toUpperCase()}</span><div className="flex gap-2">
        <button type="button" aria-label={`Monter la note ${index+1}`} disabled={!index} onClick={()=>move(note.id,-1)}><ChevronUp size={16}/></button>
        <button type="button" aria-label={`Descendre la note ${index+1}`} disabled={index>=ordered.length-1} onClick={()=>move(note.id,1)}><ChevronDown size={16}/></button>
        <button type="button" aria-label={`Supprimer la note ${index+1}`} onClick={()=>remove(note.id)} className="text-rose-200"><Trash2 size={16}/></button>
      </div></div>
      <label className="grid gap-1 text-xs text-zinc-300">Texte de la note
        <textarea value={note.body} onChange={e=>update(list.map(item=>item.id===note.id?{...item,body:e.target.value}:item))} rows={3} className="min-h-20 rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-base text-white sm:text-sm" />
      </label>
      <label className="grid gap-1 text-xs text-zinc-300">Lien vers une source officielle, facultatif
        <input type="url" value={note.sourceUrl??""} onChange={e=>update(list.map(item=>item.id===note.id?{...item,sourceUrl:e.target.value}:item))} placeholder="https://…" className="h-10 rounded-lg border border-white/15 bg-black/35 px-3 text-base text-white sm:text-sm" />
      </label>
    </div>)}
    {list.filter(note=>!ordered.some(placed=>placed.id===note.id)).map(note=><p key={note.id} className="text-xs text-amber-100">Appel en cours d’insertion : {noteMarker(note.id)}</p>)}
    <button type="button" onClick={add} className="inline-flex w-fit items-center gap-1.5 rounded-full border border-cyan-200/30 px-3 py-2 text-xs font-medium text-cyan-50"><Plus size={14}/> Ajouter une note {locale.toUpperCase()} et son appel</button>
    {message && <p role="status" className="text-xs text-cyan-50">{message}</p>}
  </section>;
}
