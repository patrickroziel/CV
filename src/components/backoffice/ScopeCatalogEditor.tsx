"use client";

import {useEffect,useState} from "react";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";
import {Button} from "@/components/ui/button";
import {getL, type LocalizedString} from "@/lib/i18n-content";
import {getScopeCatalog, scopeCollectionOf, type ScopeCatalog, type ScopeRubric} from "@/lib/scope";
import type {PortfolioData} from "@/lib/types";

type CatalogKind = keyof ScopeCatalog;
type Entry = ScopeCatalog[CatalogKind][number] & {workId?:string};
type Cloud = {data:PortfolioData;revision:number;initialized:boolean};
const selectClass="min-h-10 rounded-xl border border-white/15 bg-slate-950/85 px-3 text-sm text-white";

async function readCloud():Promise<Cloud> {
  const response=await fetch("/api/backoffice/content",{cache:"no-store"});
  if(!response.ok)throw new Error("Catalogue Scope indisponible.");
  return response.json();
}

export function ScopeCatalogEditor() {
  const [cloud,setCloud]=useState<Cloud|null>(null);
  const [open,setOpen]=useState(false);
  const [kind,setKind]=useState<CatalogKind>("collections");
  const [entry,setEntry]=useState<Entry|null>(null);
  const [created,setCreated]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const catalog=getScopeCatalog(cloud?.data.scopeCatalog);
  const entries=catalog[kind];

  useEffect(()=>{
    if(!open)return;
    let active=true;
    readCloud().then(data=>{if(active)setCloud(data);}).catch(error=>{if(active)setMessage(error.message);});
    return ()=>{active=false;};
  },[open]);

  function start(next?:Entry){
    setEntry(next?structuredClone(next):{id:crypto.randomUUID(),title:{fr:"",en:""},...(kind==="works"?{rubricId:"films" as const}:{})});
    setCreated(!next);
    setMessage("");
  }

  async function save(remove=false){
    if(!entry || !cloud?.initialized)return;
    setBusy(true);setMessage("");
    try{
      const latest=await readCloud();
      const latestCatalog=getScopeCatalog(latest.data.scopeCatalog);
      if(JSON.stringify(latestCatalog)!==JSON.stringify(catalog))throw new Error("Le catalogue a changé. Recharge les données avant de modifier cette fiche.");
      if(remove && !window.confirm("Supprimer cette fiche du catalogue Scope ?"))return;
      const clean={...entry};
      if(!clean.coverUrl?.trim())delete clean.coverUrl;
      const updated=remove?entries.filter(item=>item.id!==entry.id):created?[...entries,clean]:entries.map(item=>item.id===entry.id?clean:item);
      const scopeCatalog={...catalog,[kind]:updated};
      const response=await fetch("/api/backoffice/content",{
        method:"PUT",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({data:{...latest.data,scopeCatalog},expectedRevision:latest.revision}),
      });
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Enregistrement refusé.");
      setCloud(await readCloud());setEntry(null);setMessage("Catalogue Scope enregistré.");
    } catch(error) {
      setMessage(error instanceof Error?error.message:"Enregistrement impossible.");
    } finally {setBusy(false);}
  }
  return <details onToggle={e=>setOpen(e.currentTarget.open)} className="rounded-2xl border border-sky-200/20 bg-white/[0.045] p-4">
    <summary className="cursor-pointer text-sm font-semibold text-sky-100">Scope · Œuvres et collections</summary>
    {open&&<div className="mt-4 grid gap-4">
      {message&&<p role="status" className="text-sm text-sky-100">{message}</p>}
      {!cloud?.initialized?<p className="text-sm text-zinc-400">Le catalogue nécessite le stockage Cloudflare actif.</p>:<>
        <div className="flex flex-wrap gap-2">
          <label className="grid gap-1 text-sm">Catalogue
            <select className={selectClass} value={kind} onChange={event=>{setKind(event.target.value as CatalogKind);setEntry(null);}}>
              <option value="collections">Collections éditoriales</option><option value="works">Œuvres audiovisuelles</option>
            </select>
          </label>
          <Button type="button" className="self-end" disabled={busy} onClick={()=>start()}>Ajouter</Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {entries.map(item=><button type="button" key={item.id} onClick={()=>start(item)} disabled={busy} className="min-w-0 rounded-xl border border-white/15 px-3 py-2 text-left text-sm hover:bg-white/10">
            <span className="block break-words font-medium">{getL(item.title,"fr")}</span>
            <span className="block break-all text-xs text-zinc-400">{item.id}</span>
          </button>)}
        </div>
        {entry&&<form className="grid min-w-0 gap-3 border-t border-white/15 pt-4" onSubmit={event=>{event.preventDefault();void save();}}>
          <p className="break-all text-xs text-zinc-400">Identifiant permanent · {entry.id}</p>
          <label className="grid gap-1 text-sm">Rubrique
            <select className={selectClass} value={entry.rubricId??""} onChange={event=>setEntry({...entry,rubricId:(event.target.value || undefined) as ScopeRubric|undefined,workId:undefined})}>
              {kind==="collections"&&<option value="">Scope général</option>}<option value="experiences">Expériences</option><option value="power-influence">Pouvoir & influence</option><option value="films">Films</option><option value="series">Séries</option><option value="music-videos">Clips musicaux</option>
            </select>
          </label>
          {kind==="collections"&&entry.rubricId&&<label className="grid gap-1 text-sm">Œuvre associée
            <select className={selectClass} value={entry.workId??""} onChange={event=>setEntry({...entry,workId:event.target.value||undefined})}>
              <option value="">Sans œuvre</option>
              {catalog.works.filter(w=>w.rubricId===entry.rubricId).map(w=><option key={w.id} value={w.id}>{getL(w.title,"fr")}</option>)}
            </select>
          </label>}
          <div className="grid gap-3 sm:grid-cols-2">
            {(["fr","en"] as const).map(locale=><fieldset key={locale} className="grid min-w-0 gap-2 rounded-xl border border-white/15 p-3">
              <legend className="px-1 text-sm">{locale==="fr"?"Français":"English"}</legend>
              {(["title","subtitle","description"] as const).map(field=>{
                const common={value:entry[field]?.[locale]??"",onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>setEntry({...entry,[field]:{...entry[field],[locale]:e.target.value} as LocalizedString})};
                return <label key={field} className="grid gap-1 text-sm">{{title:"Titre",subtitle:"Sous-titre",description:"Description"}[field]}
                  {field==="description"?<Textarea {...common} rows={3} maxLength={3500}/>:<Input {...common} maxLength={field==="title"?200:3500} required={field==="title"}/>}
                </label>;
              })}
            </fieldset>)}
          </div>
          <label className="grid gap-1 text-sm">URL HTTPS de la couverture
            <Input type="url" maxLength={2000} value={entry.coverUrl??""} onChange={event=>setEntry({...entry,coverUrl:event.target.value})}/>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>Enregistrer</Button>
            <Button type="button" variant="outline" disabled={busy} onClick={()=>setEntry(null)}>Annuler</Button>
            {!created&&<Button type="button" variant="ghost" disabled={busy || (kind==="collections" && cloud.data.socialPosts.some(p=>scopeCollectionOf(p)===entry.id))} onClick={()=>void save(true)}>Supprimer</Button>}
          </div>
        </form>}
      </>}
    </div>}
  </details>;
}
