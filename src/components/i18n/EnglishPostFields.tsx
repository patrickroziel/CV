"use client";
import {useState} from "react";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";
import type {LocalizedString} from "@/lib/i18n-content";

type Field = "title" | "subtitle" | "articleSubtitle" | "description";
type Values = Record<Field,LocalizedString>;
const labels:Record<Field,string>={title:"Titre anglais",subtitle:"Sous-titre anglais",articleSubtitle:"Chapeau anglais",description:"Texte anglais (HTML et repères de médias)"};
export function EnglishPostFields({id,values,onChange,scope}:{id?:string;values:Values;onChange:(field:Field,value:LocalizedString)=>void;scope:boolean}){
  const [generated,setGenerated]=useState<Partial<Record<Field,string>>>({});
  const [message,setMessage]=useState("");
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
    {(Object.keys(labels) as Field[]).filter(k=>scope || k!=="articleSubtitle").map(key=>{
      const value=values[key].en ?? generated[key] ?? "";
      const props={value,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>onChange(key,{...values[key],en:e.target.value})};
      return <label key={key} className="mt-3 grid gap-1 text-sm">{labels[key]}{key==="description"?<Textarea {...props} rows={14}/>:<Input {...props}/>}</label>;
    })}
  </details>;
}
