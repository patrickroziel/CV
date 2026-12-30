"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { WaterIcon, AirIcon, WoodIcon, LightsIcon } from "@/components/layout/universe-icons";
import Link, { useEditionLanguage } from "@/components/i18n/EditionLink";
import type { SearchFilter, SearchResult } from "@/lib/search";

const universes = {
  notes: { label: "Notes", Icon: WaterIcon, color: "text-sky-300" },
  air: { label: "Scope", Icon: AirIcon, color: "text-slate-200" },
  work: { label: "Work", Icon: WoodIcon, color: "text-green-300" },
  lights: { label: "Lights", Icon: LightsIcon, color: "text-orange-300" },
};
const filters: SearchFilter[] = ["all", "notes", "air", "work", "lights"];

export function UniversalSearch() {
  const searchWorker=useRef<Worker|null>(null);
  const language = useEditionLanguage();
  const fr = language === "fr";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SearchFilter>("all");
  const [state, setState] = useState<{ key: string; results: SearchResult[]; error: boolean; partial: boolean }>({ key: "", results: [], error: false, partial: false });
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLUListElement>(null);
  const key = JSON.stringify([query.trim(), filter, language]);
  useEffect(()=>{if(!open)return;return ()=>{searchWorker.current?.terminate();searchWorker.current=null}},[open]);
  const ready = query.trim().length >= 2;
  const waiting = ready && state.key !== key;
  const results = !waiting && ready ? state.results : [];
  useEffect(() => {
    if (!open || !ready) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        if(process.env.NEXT_PUBLIC_MODULAR_SEARCH==="sandbox-v2"){
          const worker=searchWorker.current??=new Worker("/search-worker.js",{type:"module"});
          worker.onmessage=({data})=>{
            if(data.key===key && !controller.signal.aborted)setState(data);
          };
          worker.onerror=()=>{
            if(!controller.signal.aborted)setState({key,results:[],error:true,partial:false});
          };
          worker.postMessage({key,query:query.trim(),filter,language});
          return;
        }
        const params = new URLSearchParams({ q: query.trim(), universe: filter, lang: language });
        const response = await fetch("/api/search?" + params, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("search");
        const payload = await response.json() as { results: SearchResult[]; partial?: boolean };
        if (!controller.signal.aborted) setState({ key, results: payload.results, error: false, partial: Boolean(payload.partial) });
      } catch {
        if (!controller.signal.aborted) setState({ key, results: [], error: true, partial: false });
      }
    }, 280);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, ready, query, filter, language, key]);

  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <button type="button" className="glass-chip inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold text-zinc-100 hover:bg-white/10 sm:h-9 sm:px-3 sm:text-xs" aria-label={fr ? "Recherche" : "Search"} title={fr ? "Recherche" : "Search"}>
        <Search className="h-3.5 w-3.5 text-cyan-200" aria-hidden="true" />
        <span>{fr ? "Recherche" : "Search"}</span>
      </button>
    </DialogTrigger>
    <DialogContent size="form" className="max-w-[42rem] gap-3" onOpenAutoFocus={event => { event.preventDefault(); inputRef.current?.focus(); }}>
      <DialogTitle>{fr ? "Recherche universelle" : "Search the site"}</DialogTitle>
      <DialogDescription>{fr ? "Rechercher dans les quatre univers publics." : "Search across all four public universes."}</DialogDescription>
      <input ref={inputRef} aria-label={fr ? "Rechercher" : "Search query"} type="search" maxLength={200} value={query} onChange={event => setQuery(event.target.value)} placeholder={fr ? "Titre, mot-clé, auteur…" : "Title, keyword, author…"} className="min-w-0 w-full rounded-xl border border-cyan-100/20 bg-black/30 px-3 py-3 text-base outline-none focus:ring-2 focus:ring-cyan-200/50"
        onKeyDown={event => { if (event.key === "ArrowDown" && results.length) { event.preventDefault(); resultRef.current?.querySelector("a")?.focus(); } }} />
      <div role="group" aria-label={fr ? "Univers" : "Universes"} className="flex flex-wrap gap-1">
        {filters.map(item => <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)} className={"rounded-full border px-3 py-2 text-xs " + (filter === item ? "border-cyan-200 bg-cyan-200 text-zinc-950" : "border-white/15 text-zinc-200")}>{item === "all" ? (fr ? "Tous" : "All") : universes[item].label}</button>)}
      </div>
      <div role="status" aria-live="polite" className="text-sm text-zinc-400">
        {!ready ? (fr ? "Saisis au moins deux caractères." : "Enter at least two characters.") : waiting ? (fr ? "Recherche en cours…" : "Searching…") : state.error ? (fr ? "Recherche indisponible. Réessaie." : "Search unavailable. Try again.") : !results.length ? (fr ? "Aucun résultat." : "No results.") : (fr ? results.length + " résultat(s)" : results.length + " result(s)")}
        {ready && !waiting && state.partial && <p className="mt-1 text-xs">{fr ? "Traductions en cache uniquement." : "Cached translations only; some results may be in English."}</p>}
      </div>
      <ul ref={resultRef} className="grid gap-1.5" onKeyDown={event => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        const links = Array.from(resultRef.current?.querySelectorAll("a") ?? []);
        const index = links.indexOf(document.activeElement as HTMLAnchorElement);
        if (index < 0) return;
        event.preventDefault();
        if (event.key === "ArrowUp" && index === 0) inputRef.current?.focus();
        else links[Math.max(0, Math.min(links.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)))]?.focus();
      }}>
        {results.map(result => {
          const { Icon, label, color } = universes[result.universe];
          const ResultLink=result.id.startsWith("v2:")?"a":Link;
          return <li key={result.id}><ResultLink href={result.href} onClick={() => setOpen(false)} className="block rounded-xl border border-white/10 bg-white/[0.04] p-3 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-cyan-200">
            <span className={"flex items-center gap-1.5 text-xs " + color}><Icon className="h-4 w-4" />{label}</span>
            <span className="mt-1 block break-words font-semibold text-zinc-50">{result.title}</span>
            <span className="mt-1 block break-words text-sm text-zinc-300">{result.excerpt}</span>
          </ResultLink></li>;
        })}
      </ul>
    </DialogContent>
  </Dialog>;
}
