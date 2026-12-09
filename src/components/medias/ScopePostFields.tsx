"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getL } from "@/lib/i18n-content";
import { scopeCopy, scopeRubrics, type ScopeCatalog, type ScopePlacement, type ScopeRubric } from "@/lib/scope";

const selectClass="min-h-10 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3 text-sm text-white";

export function ScopePostFields({catalog,value,onChange,episode,onEpisode,legacy}:{catalog:ScopeCatalog;value:ScopePlacement;onChange:(placement:ScopePlacement)=>void;episode:string;onEpisode:(value:string)=>void;legacy:boolean}) {
  const {rubricId,workId,collectionId,scopeNumbering,audiovisualReferences,spoilerWarning}=value;
  const references=audiovisualReferences??[];
  const availableCollections=catalog.collections.filter(c=>(c.rubricId??null)===(rubricId??null) && (!workId || !c.workId || c.workId===workId));
  const selected=catalog.collections.find(c=>c.id===collectionId);
  return <fieldset className="grid gap-3 rounded-2xl border border-sky-200/20 bg-sky-500/[0.05] p-4">
    <legend className="px-1 text-sm font-medium text-sky-100">Classement Scope</legend>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">Rubrique
        <select className={selectClass} value={rubricId??""} onChange={event=>{
          const rubricId=(event.target.value || null) as ScopeRubric|null;
          onChange({...value,rubricId,workId:null,collectionId:null,audiovisualReferences:[],spoilerWarning:rubricId?spoilerWarning:null,scopeNumbering:scopeNumbering==="auto"?"none":scopeNumbering});
        }}>
          <option value="">Scope général</option>{scopeRubrics.map(id=><option key={id} value={id}>{scopeCopy.fr[id]}</option>)}
        </select>
      </label>
      {(rubricId==="films"||rubricId==="series"||rubricId==="music-videos")&&<label className="grid gap-1 text-sm">Œuvre audiovisuelle <span className="text-xs text-zinc-400">Facultatif</span>
        <select className={selectClass} value={workId??""} onChange={event=>{
          const workId=event.target.value || null;
          onChange({...value,workId,collectionId:workId && selected?.workId && workId!==selected.workId?null:collectionId});
        }}>
          <option value="">{selected?.workId?"Œuvre de la collection":"Sans œuvre associée"}</option>
          {catalog.works.filter(w=>w.rubricId===rubricId).map(w=><option key={w.id} value={w.id}>{getL(w.title,"fr")}</option>)}
        </select>
      </label>}
      <label className="grid gap-1 text-sm">Collection
        <select className={selectClass} value={collectionId??""} onChange={event=>{
          const collectionId=event.target.value || null;
          onChange({...value,collectionId,scopeNumbering:!collectionId && scopeNumbering==="auto"?"none":scopeNumbering});
        }}>
          <option value="">{legacy?"Collection historique (champ Série)":"Sans collection"}</option>
          {availableCollections.map(c=><option key={c.id} value={c.id}>{getL(c.title,"fr")}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Numérotation éditoriale
        <select className={selectClass} value={scopeNumbering??(episode?"legacy":"none")} onChange={event=>onChange({...value,scopeNumbering:event.target.value==="legacy"?undefined:event.target.value as ScopePlacement["scopeNumbering"]})}>
          {episode&&!scopeNumbering&&<option value="legacy">Conserver le numéro existant</option>}
          <option value="none">Sans numéro</option><option value="manual">Manuelle</option>
          <option value="auto" disabled={!collectionId}>Automatique (dans la collection)</option>
        </select>
      </label>
      {(scopeNumbering==="manual" || (episode && !scopeNumbering))&&<label className="grid gap-1 text-sm">Numéro éditorial
        <Input inputMode="numeric" value={episode} onChange={event=>onEpisode(event.target.value)} />
      </label>}
    </div>
    {rubricId==="series"&&<div className="grid gap-2">
      <p className="text-sm font-medium">Saisons et épisodes de la série</p>
      {references.map((ref,index)=><div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
        {(["season","episode"] as const).map(field=><label key={field} className="grid gap-1 text-xs">{scopeCopy.fr[field]}
          <Input type="number" min={1} max={field==="season"?999:9999} value={ref[field]??""} onChange={e=>{
            const next=references.map((r,i)=>i===index?{...r,[field]:e.target.value?Number(e.target.value):undefined}:r);
            onChange({...value,audiovisualReferences:next});
          }}/>
        </label>)}
        <button type="button" className="min-h-10 px-2 text-sm text-sky-200 underline" onClick={()=>onChange({...value,audiovisualReferences:references.filter((_,i)=>i!==index)})}>Retirer</button>
      </div>)}
      <button type="button" disabled={references.length>=25} className="w-fit rounded-xl border border-sky-200/25 px-3 py-2 text-xs text-sky-100 disabled:opacity-40" onClick={()=>onChange({...value,audiovisualReferences:[...references,{}]})}>Ajouter une référence</button>
    </div>}
    {rubricId&&<div className="grid gap-2 sm:grid-cols-2">
      {(["fr","en"] as const).map(lang=><label key={lang} className="grid gap-1 text-sm">Avertissement de spoilers ({lang.toUpperCase()})
        <Textarea maxLength={1000} rows={2} value={spoilerWarning?.[lang]??""} onChange={event=>onChange({...value,spoilerWarning:{...spoilerWarning,[lang]:event.target.value}})}/>
      </label>)}
    </div>}
  </fieldset>;
}
