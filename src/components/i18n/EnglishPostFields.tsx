"use client";
import {useEffect,useRef,useState} from "react";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";
import type {LocalizedString} from "@/lib/i18n-content";

type Field = "title" | "subtitle" | "articleSubtitle" | "description";
type Values = Record<Field,LocalizedString>;
const labels:Record<Field,string>={title:"Titre anglais",subtitle:"Sous-titre anglais",articleSubtitle:"Chapeau anglais",description:"Texte anglais (HTML et repères de médias)"};
export function EnglishPostFields({id,values,onChange,scope,insertNote}:{id?:string;values:Values;onChange:(field:Field,value:LocalizedString)=>void;scope:boolean;insertNote?:{nonce:string;token:string}}){
  const [generated,setGenerated]=useState<Partial<Record<Field,string>>>({});
  const [message,setMessage]=useState("");
  const bodyRef=useRef<HTMLTextAreaElement>(null);
  const handledNote=useRef<string|null>(null);
  const caret=useRef<number|null>(null);
  useEffect(()=>{
    if(!insertNote || handledNote.current===insertNote.nonce)return;
    handledNote.current=insertNote.nonce;
    const body=values.description.en ?? generated.description ?? "";
    if(!body)return;
    const at=Math.min(caret.current??body.length,body.length);
    onChange("description",{...values.description,en:body.slice(0,at)+insertNote.token+body.slice(at)});
  },[insertNote?.nonce]);
  async function load(){
    if(!id)return;
    const r=await fetch("/api/backoffice/english?id="+encodeURIComponent(id),{cache:"no-store"});
    if(!r.ok){setMessage("La traduction enregistrée n’est pas disponible.");return;}
    const result=await r.json();setGenerated(result.fields);
    setMessage(result.pending?"Traduction en préparation.":"Version anglaise chargée.");
  }
  return <details className="rounded-2xl border border-white/15 p-4" onToggle={e=>{if(e.currentTarget.open && !message)void load();}}>
    <summary className="cursor-pointer">Relire et corriger la version anglaise</summary>
    {message && <p role="status" className="mt-2 text-xs text-zinc-400">{message}</p>}
    {generated.description && !values.description.en && <button type="button" className="mt-2 rounded-lg border border-cyan-200/30 px-3 py-1.5 text-xs text-cyan-50" onClick={()=>onChange("description",{...values.description,en:generated.description})}>Utiliser le texte anglais existant pour éditer ses notes</button>}
    {(Object.keys(labels) as Field[]).filter(k=>scope || k!=="articleSubtitle").map(key=>{
      const value=values[key].en ?? generated[key] ?? "";
      const props={value,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>onChange(key,{...values[key],en:e.target.value})};
      return <label key={key} className="mt-3 grid gap-1 text-sm">{labels[key]}{key==="description"?<Textarea {...props} ref={bodyRef} onSelect={e=>{caret.current=e.currentTarget.selectionStart;}} rows={14}/>:<Input {...props}/>}</label>;
    })}
  </details>;
}
