"use client";
import { openCardSurface } from "@/components/shared/openCardSurface";
import {useEditionLanguage} from "@/components/i18n/EditionLink";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import Link from "@/components/i18n/EditionLink";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Image, LayoutGrid, MessageSquareQuote, Play, Trash2, Type, X } from "lucide-react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { LightsIcon } from "@/components/layout/universe-icons";
import { UniversesWidget } from "@/components/notes/UniversesWidget";
import { SectionDock } from "@/components/layout/SectionDock";
import { LightActions } from "@/components/lights/LightActions";
import { XEmbed } from "@/components/projects/XEmbed";
import { collectLightCards, type LightCard } from "@/lib/lights";
import type { InlinePostMedia, LightKind, LightRatio } from "@/lib/types";
import { getL, setL } from "@/lib/i18n-content";
import { mediaMarker } from "@/lib/post-inline-media";
import { uploadToBlob, MEDIA_FOLDERS } from "@/lib/blob-upload";
import { vimeoCanonical, xPostUrl, youtubeEmbedUrl, youtubeVideoId } from "@/lib/utils";

const FILTERS: { id: "all" | LightKind; label: string }[] = [
  { id: "all", label: "Tout" },
  { id: "words", label: "Mots" },
  { id: "quote", label: "Citations" },
  { id: "image", label: "Images" },
  { id: "video", label: "Vidéos" },
  { id: "x", label: "X" },
  { id: "instagram", label: "Instagram" },
];
const FILTER_ICONS = { all: LayoutGrid, words: Type, quote: MessageSquareQuote, image: Image, video: Play, x: X, instagram: Camera };

const RATIOS: { id: LightRatio; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "1:1", label: "Carré" },
  { id: "4:5", label: "Portrait" },
  { id: "16:9", label: "Paysage" },
];

function frameClass(kind: LightCard["kind"], ratio: LightRatio) {
  if (ratio === "1:1") return "relative aspect-square";
  if (ratio === "4:5") return "relative aspect-[4/5]";
  if (ratio === "16:9") return "relative aspect-video";
  if (kind === "image") return "";
  if (kind === "instagram") return "relative aspect-[4/5]";
  return "relative aspect-video";
}

const KINDS: { id: LightKind; label: string }[] = [
  { id: "words", label: "Quelques mots" },
  { id: "quote", label: "Citation" },
  { id: "image", label: "Image" },
  { id: "video", label: "Vidéo" },
  { id: "x", label: "Post X" },
  { id: "instagram", label: "Post Instagram" },
];

function FileStill({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const seek = () => {
      const mark = Math.min(0.5, (video.duration || 1) / 5);
      try { video.currentTime = mark; } catch { /* the first frame stays */ }
    };
    video.addEventListener("loadeddata", seek, { once: true });
    const load = () => { video.src = src; };
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer?.disconnect();
        load();
      }
    }, { rootMargin: "400px" });
    if (observer) observer.observe(video);
    else load();
    return () => {
      observer?.disconnect();
      video.removeEventListener("loadeddata", seek);
    };
  }, [src]);
  return (
    <video
      ref={ref}
      muted
      playsInline
      preload="auto"
      className="pointer-events-none h-full w-full bg-black object-contain"
    />
  );
}

function articleId(href: string | null) {
  return href?.match(/^\/(?:notes|air)\/([^/?#]+)$/)?.[1] ?? null;
}

function shareUrlOf(item: LightCard) {
  return `https://patrickroziel.com/lights/${encodeURIComponent(item.id)}#${encodeURIComponent(item.id)}`;
}

function embedOf(item: LightCard, id: string): InlinePostMedia | null {
  if (item.kind === "quote" && item.text) {
    const lines = [`« ${item.text} »`];
    if (item.author) lines.push(item.author);
    if (item.quoteSource) lines.push(item.quoteSource);
    return { id, type: "text", title: "", body: lines.join("\n") };
  }
  if ((item.kind === "words" || item.kind === "quote") && item.text) {
    return { id, type: "text", title: "", body: item.text };
  }
  if (!item.mediaUrl) return null;
  if (item.kind === "image") return { id, type: "image", url: item.mediaUrl };
  if (item.kind === "x") return { id, type: "x", url: item.mediaUrl };
  if (item.kind === "instagram") return { id, type: "text", title: "Instagram", body: item.mediaUrl };
  if (youtubeVideoId(item.mediaUrl)) return { id, type: "youtube", url: item.mediaUrl };
  if (vimeoCanonical(item.mediaUrl)) return { id, type: "vimeo", url: item.mediaUrl };
  if (item.kind === "video") return { id, type: "video", url: item.mediaUrl, ...(item.thumb ? { posterUrl: item.thumb } : {}) };
  return null;
}

async function frameFile(file: File) {
  const local = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = local;
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("Aperçu impossible."));
    });
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      video.addEventListener("seeked", done, { once: true });
      window.setTimeout(done, 800);
      try { video.currentTime = Math.min(2, Math.max(0.4, (video.duration || 1) / 3)); } catch { done(); }
    });
    if (!video.videoWidth) return null;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((value) => resolve(value), "image/jpeg", 0.82));
    return blob ? new File([blob], "apercu.jpg", { type: "image/jpeg" }) : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(local);
  }
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(iso: string, language:string) {
  if (!iso) return "";
  const value = new Date(`${iso}T12:00:00`);
  return Number.isNaN(value.getTime()) ? iso : value.toLocaleDateString(language==="en-US"?"en-US":"fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

function MediaFace({ item, open, onOpen, priority }: { priority: boolean; item: LightCard; open: boolean; onOpen: () => void }) {
  const ui = useEditionCopy();
  if (item.kind === "words" || item.kind === "quote" || item.kind === "x") return null;
  if (item.kind === "instagram" && item.embed) {
    return <iframe loading="lazy" src={item.embed} title={ui(item.text || "Instagram")} className="absolute inset-0 h-full w-full bg-white" allow="encrypted-media" />;
  }
  if (open && item.embed) {
    return (
      <iframe
        src={youtubeEmbedUrl(item.mediaUrl || "", { autoplay: true }) ?? item.embed}
        title={ui(item.text || "Vidéo")}
        className="absolute inset-0 h-full w-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    );
  }
  if (open && item.file && item.mediaUrl) {
    return <video src={item.mediaUrl} poster={item.thumb || undefined} className="absolute inset-0 h-full w-full bg-black object-contain" controls autoPlay playsInline />;
  }
  if (item.kind === "image" && item.mediaUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={item.mediaUrl}
        loading={priority ? "eager" : "lazy"} decoding="async"
        alt=""
        className={item.ratio === "original" ? "block h-auto w-full" : "absolute inset-0 h-full w-full object-contain"}
      />
    );
  }
  if (item.kind === "video") {
    return (
      <button type="button" onClick={onOpen} className="absolute inset-0" aria-label={ui("Lire la vidéo")}>
        {item.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img loading="lazy" decoding="async" src={item.thumb} alt="" className="h-full w-full object-contain" />
        ) : item.file && item.mediaUrl ? (
          <FileStill src={item.mediaUrl} />
        ) : (
          <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(125,211,252,0.28),transparent_42%),linear-gradient(160deg,#071422,#02060c)]" />
        )}
        <span className="absolute inset-0 bg-black/20" />
        <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/40 bg-black/35 text-white">
          <LightsIcon className="h-5 w-5" />
        </span>
      </button>
    );
  }
  return null;
}

function QuoteBody({ item }: { item: LightCard }) {
  const ui = useEditionCopy();
  return (
    <div>
      {item.text ? <p className="font-serif text-lg leading-snug text-white">« {ui(item.text)} »</p> : null}
      {item.author ? <p className="mt-2 text-sm font-bold text-white">{ui(item.author)}</p> : null}
      {item.quoteSource ? (
        item.sourceUrl ? (
          <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 block text-xs text-white/55 underline-offset-2 hover:text-white hover:underline">{ui(item.quoteSource)}</a>
        ) : (
          <p className="mt-1 text-xs text-white/55">{ui(item.quoteSource)}</p>
        )
      ) : null}
    </div>
  );
}

function QuoteEditor({ item, onSave }: { item: LightCard; onSave: (partial: { text: string; author: string; source: string; sourceUrl?: string }) => void }) {
  const ui = useEditionCopy();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(item.text);
  const [author, setAuthor] = useState(item.author);
  const [source, setSource] = useState(item.quoteSource);
  const [sourceUrl, setSourceUrl] = useState(item.sourceUrl ?? "");
  const [error, setError] = useState("");
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="text-[11px] font-semibold text-cyan-100">{ui("Modifier")}</button>;
  return (
    <form className="mt-2 grid w-full gap-2" onSubmit={(event) => {
      event.preventDefault();
      const quote = text.replace(/\s+/g, " ").trim();
      const link = sourceUrl.trim();
      if (!quote) { setError("Écris la citation."); return; }
      if (link && !link.startsWith("https://")) { setError("Le lien doit commencer par https://"); return; }
      onSave({ text: quote, author: author.replace(/\s+/g, " ").trim(), source: source.replace(/\s+/g, " ").trim(), sourceUrl: link || undefined });
      setError("");
      setOpen(false);
    }}>
      <textarea value={text} onChange={(event) => setText(event.target.value)} rows={3} maxLength={500} placeholder={ui("Citation")} className="w-full resize-y rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none" />
      <input value={author} onChange={(event) => setAuthor(event.target.value)} maxLength={160} placeholder={ui("Nom")} className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none" />
      <input value={source} onChange={(event) => setSource(event.target.value)} maxLength={240} placeholder={ui("Source")} className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none" />
      <input value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} maxLength={400} placeholder={ui("Lien https://")} className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none" />
      {error ? <p className="text-sm text-red-200">{ui(error)}</p> : null}
      <div className="flex gap-2">
        <button type="submit" className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-zinc-950">{ui("Enregistrer")}</button>
        <button type="button" onClick={() => setOpen(false)} className="text-[11px] text-zinc-300">{ui("Annuler")}</button>
      </div>
    </form>
  );
}

function LightComposer() {
  const ui = useEditionCopy();
  const { addLightNote } = usePortfolio();
  const [kind, setKind] = useState<LightKind>("words");
  const [text, setText] = useState("");
  const [author, setAuthor] = useState("");
  const [source, setSource] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [url, setUrl] = useState("");
  const [thumb, setThumb] = useState<string | null>(null);
  const [ratio, setRatio] = useState<LightRatio>("original");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const needsUrl = kind === "image" || kind === "video" || kind === "x" || kind === "instagram";

  async function onFile(file: File) {
    setBusy(true);
    setError("");
    try {
      const uploaded = await uploadToBlob(file, { folder: MEDIA_FOLDERS.media });
      setUrl(uploaded.url);
      const video = file.type.startsWith("video/");
      setKind(video ? "video" : "image");
      if (video) {
        const poster = await frameFile(file);
        if (poster) {
          const shot = await uploadToBlob(poster, { folder: MEDIA_FOLDERS.media });
          setThumb(shot.url);
        }
      } else {
        setThumb(null);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  function publish() {
    const words = (kind === "quote" ? text : text).replace(/\s+/g, " ").trim();
    let link = url.trim();
    if ((kind === "words" || kind === "quote") && !words) {
      setError(kind === "quote" ? "Écris la citation." : "Écris quelques mots.");
      return;
    }
    const origin = sourceUrl.trim();
    if (kind === "quote" && origin && !origin.startsWith("https://")) {
      setError("Le lien de la source doit commencer par https://");
      return;
    }
    if (needsUrl && kind !== "x" && !link.startsWith("https://")) {
      setError("Il faut une adresse https.");
      return;
    }
    if (kind === "x") {
      const raw = link.startsWith("http://") ? `https://${link.slice(7)}` : link;
      const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw.replace(/^\/\//, "")}`;
      const canonical = xPostUrl(withProtocol);
      if (!canonical) {
        setError("Colle le lien d’un post X, avec /status/ dans l’adresse.");
        return;
      }
      link = canonical;
    }
    addLightNote({
      id: crypto.randomUUID(),
      kind,
      text: words,
      url: needsUrl ? link : null,
      ratio: kind === "image" || kind === "video" ? ratio : "original",
      thumb: kind === "video" ? thumb : null,
      date: today(),
      postedAt: new Date().toISOString(),
      visible: true,
      ...(kind === "video" && thumb ? { thumb, posterUrl: thumb } : {}),
      ...(kind === "quote" && author.trim() ? { author: author.replace(/\s+/g, " ").trim() } : {}),
      ...(kind === "quote" && source.trim() ? { source: source.replace(/\s+/g, " ").trim() } : {}),
      ...(kind === "quote" && origin ? { sourceUrl: origin } : {}),
    });
    setText("");
    setAuthor("");
    setSource("");
    setSourceUrl("");
    setUrl("");
    setThumb(null);
    setError("");
  }

  return (
    <form className="mb-6 rounded-2xl border border-white/15 bg-black/35 p-4" onSubmit={(event) => { event.preventDefault(); publish(); }}>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-cyan-100/80">{ui("Publier dans Lights")}</p>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {KINDS.map((entry) => (
          <button key={entry.id} type="button" onClick={() => setKind(entry.id)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${kind === entry.id ? "border-white/50 bg-white text-zinc-950" : "border-white/15 text-zinc-200"}`}>
            {ui(entry.label)}
          </button>
        ))}
      </div>
      {kind === "quote" ? (
        <div className="grid gap-2">
          <textarea value={text} onChange={(event) => setText(event.target.value)} rows={4} maxLength={500} placeholder={ui("Citation")} className="w-full resize-y rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-base text-white outline-none" />
          <input value={author} onChange={(event) => setAuthor(event.target.value)} maxLength={160} placeholder={ui("Nom")} className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-base text-white outline-none" />
          <input value={source} onChange={(event) => setSource(event.target.value)} maxLength={240} placeholder={ui("Source — média, ouvrage, interview ou événement")} className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-base text-white outline-none" />
          <input value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} maxLength={400} placeholder={ui("Lien de la source, https://")} className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-base text-white outline-none" />
        </div>
      ) : (
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={2}
        maxLength={500}
        placeholder={ui("Quelques mots, si tu veux")}
        className="w-full resize-y rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-base text-white outline-none"
      />
      )}
      {needsUrl && (
        <input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder={ui(kind === "image" || kind === "video" ? "Adresse du fichier, ou envoie-le" : "Adresse du post")}
          className="mt-2 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-base text-white outline-none"
        />
      )}
      {(kind === "image" || kind === "video") && (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={ui("Ratio")}>
          {RATIOS.map((entry) => (
            <button key={entry.id} type="button" onClick={() => setRatio(entry.id)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${ratio === entry.id ? "border-white/50 bg-white text-zinc-950" : "border-white/15 text-zinc-200"}`}>
              {ui(entry.label)}
            </button>
          ))}
        </div>
      )}
      {(kind === "image" || kind === "video") && (
        <label className="mt-2 inline-flex cursor-pointer text-xs font-medium text-cyan-100">
          {ui(busy ? "Envoi…" : "Envoyer un fichier")}
          <input type="file" accept={kind === "video" ? "video/*" : "image/*,video/*"} className="sr-only" disabled={busy} onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void onFile(file);
          }} />
        </label>
      )}
      {error && <p className="mt-2 text-sm text-red-200">{ui(error)}</p>}
      <button type="submit" disabled={busy} className="mt-3 rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 disabled:opacity-50">{ui(" Publier · ")}{ui(formatDate(today(),"fr"))}
      </button>
    </form>
  );
}

type LightPage = {lang:string; first:LightCard[]; total:number; counts:Record<string,number>; pageSize:number; revision:string};
export function LightsFeed({focusId,projection}:{focusId?:string;projection?:LightPage}={}) {
  const language=useEditionLanguage();
  const ui = useEditionCopy();
  const { data, l, editMode, removeLightNote, updateLightNote, updateSocialPost } = usePortfolio();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [embedId, setEmbedId] = useState<string | null>(null);
  const [embedNote, setEmbedNote] = useState("");
  const [detail,setDetail]=useState<string>();
  useEffect(()=>{
    if(!projection)return;
    const match=window.location.pathname.match(/^\/(?:fr\/)?lights\/(.+)$/);
    if(match){try{setDetail(decodeURIComponent(match[1]))}catch{setDetail("")}}
  },[projection]);
  const [extra,setExtra]=useState<LightCard[]>([]);
  const [failed,setFailed]=useState(false);
  const marker=useRef<HTMLDivElement>(null);
  const projected=projection && !editMode && !focusId && !failed ? projection : undefined;
  const loaded=(projected?.first.length??0)+extra.length;
  const more=!!projected && loaded<projected.total;
  useEffect(()=>{
    if(!projected || !more || !marker.current)return;
    const controller=new AbortController();
    const page=loaded/projected.pageSize;
    let started=false;
    async function next(view:LightPage){
      if(started)return;
      started=true;
      try{
        const res=await fetch("/api/modules/lights/"+view.lang+"/"+page,{signal:controller.signal});
        if(!res.ok || res.headers.get("X-Shadow-Revision")!==view.revision)throw Error("Stale projection");
        const rows=await res.json() as LightCard[];
        if(!Array.isArray(rows)||rows.length!==Math.min(view.pageSize,view.total-loaded))throw Error("Incomplete page");
        if(!controller.signal.aborted)setExtra(prev=>prev.concat(rows));
      }catch{if(!controller.signal.aborted)setFailed(true)}
    }
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting))void next(projected);
    },{rootMargin:"800px"});
    observer.observe(marker.current);
    if(filter!=="all" || detail)void next(projected);
    return ()=>{observer.disconnect();controller.abort()};
  },[projected,loaded,more,filter,detail]);
  const frozenItems = useMemo(
    () => projected ? projected.first.concat(extra) : projection && failed && !editMode ? projection.first.concat(extra) : collectLightCards({
      posts: data.socialPosts ?? [],
      projects: data.projects ?? [],
      notes: data.lightNotes ?? [],
      showreel: data.mainShowreel,
      features: data.featureVideos,
      titleOf: (value, fallback) => (value ? l(value).trim() : "") || fallback,
      includeHidden: editMode,
    }),
    [projection,projected,extra,failed,data.socialPosts, data.projects, data.lightNotes, data.mainShowreel, data.featureVideos, l, editMode],
  );
  const v2End=useRef<HTMLDivElement>(null);
  const [updates,setUpdates]=useState<{language:string;cards:LightCard[]}>({language:"",cards:[]});
  useEffect(()=>{
    if(editMode||process.env.NEXT_PUBLIC_V2_FEEDS!=="1")return;
    const controller=new AbortController();
    const lang=language.split("-")[0];
    let observer:IntersectionObserver|undefined;
    function nearEnd(){
      return new Promise<void>(resolve=>{
        if(!v2End.current||!("IntersectionObserver" in window)){resolve();return}
        observer=new IntersectionObserver(entries=>{
          if(entries.some(entry=>entry.isIntersecting)){observer?.disconnect();resolve()}
        },{rootMargin:"800px"});
        observer.observe(v2End.current);
        controller.signal.addEventListener("abort",()=>resolve(),{once:true});
      });
    }
    async function read(){
      const cards:LightCard[]=[];
      let generation="";
      for(let page=0;page<7;page++){
        const r=await fetch("/api/publications/"+lang+"/feed/lights/"+page,{cache:"no-store",credentials:"omit",signal:controller.signal});
        if(!r.ok)throw Error();
        const data=await r.json();
        if(!data.generation||data.lang!==lang||data.items.length>24||(page&&data.generation!==generation))throw Error();
        generation=data.generation;
        for(const row of data.items){
          const seen=new Set<string>();
          const add=(id:string,kind:"image"|"video"|"quote",mediaUrl:string|null,text:string)=>{
            if(mediaUrl&&seen.has(mediaUrl))return;
            if(mediaUrl)seen.add(mediaUrl);
            cards.push({id:"v2-"+row.id+"-"+id,kind,text,date:row.publishedAt.slice(0,10),postedAt:row.publishedAt,
              mediaUrl,thumb:kind==="image"?mediaUrl:null,embed:null,file:kind==="video",href:row.path,
              source:row.section,author:row.byline||"",quoteSource:"",sourceUrl:null,ownId:null,ratio:"original"});
          };
          if(row.section==="lights")add("quote","quote",null,row.summary||row.title);
          if(row.cover)add("cover","image",row.cover,row.title);
          if(row.coverVideoUrl)add("motion","video",row.coverVideoUrl,row.title);
          for(const m of row.visuals||[])add("media-"+m.id,m.kind,m.url,m.caption||row.title);
        }
        if(controller.signal.aborted)return;
        setUpdates({language,cards:cards.slice()});
        if(data.next===null)break;
        await nearEnd();
        if(controller.signal.aborted)return;
        if(data.next!==page+1)throw Error();
      }

    }
    void read().catch(()=>{if(!controller.signal.aborted)setUpdates({language,cards:[]})});
    return ()=>{observer?.disconnect();controller.abort()};
  },[editMode,language]);
  const additions=!editMode&&updates.language===language?updates.cards:[];
  const items=additions.length?[...additions,...frozenItems]:frozenItems;
  focusId=focusId??detail;
  const visible = filter === "all" ? items : items.filter((item) => item.kind === filter);
  const articles = (data.socialPosts ?? []).filter((post) => post.visible !== false);
  const embedding = items.find((item) => item.id === embedId) ?? null;

  function placeInArticle(postId: string) {
    if (!embedding) return;
    const post = articles.find((item) => item.id === postId);
    if (!post) return;
    const id = crypto.randomUUID();
    const media = embedOf(embedding, id);
    if (!media) {
      setEmbedNote("Ce post ne peut pas entrer dans un article.");
      return;
    }
    const description = getL(post.description, "fr");
    const marker = `<p>${mediaMarker(id)}</p>`;
    updateSocialPost(postId, {
      inlineMedia: [...(post.inlineMedia ?? []), media],
      description: setL(post.description, "fr", description.includes(mediaMarker(id)) ? description : `${description}${marker}`),
    });
    const section = post.universe === "air" ? "Air" : "Notes";
    setEmbedNote(`Intégré dans ${section} · ${l(post.title).trim() || "Sans titre"}.`);
    setEmbedId(null);
  }

  return (
    <div className="mx-auto grid min-w-0 max-w-[1180px] gap-4 px-3 pb-28 sm:px-6 md:grid-cols-[220px_minmax(0,1fr)] md:gap-10 md:pb-40 lg:grid-cols-[220px_minmax(0,760px)] lg:gap-16 lg:px-8">
      <aside className="min-w-0">
        <div className="universe-rail hidden md:block">
          <nav aria-label={ui("Filtres")} className="space-y-0.5">
            {FILTERS.map((entry) => {
              const active = filter === entry.id;
              const total = projected ? (entry.id==="all"?projected.total+additions.length:(projected.counts[entry.id]??0)+additions.filter(x=>x.kind===entry.id).length) : entry.id === "all" ? items.length : items.filter((item) => item.kind === entry.id).length;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setFilter(active && entry.id !== "all" ? "all" : entry.id)}
                  className={[
                    "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors",
                    active ? "bg-white/[0.12] text-white" : "text-white/70 hover:bg-white/[0.08] hover:text-white",
                  ].join(" ")}
                >
                  <span className="truncate">{ui(entry.label)}</span>
                  <span className="text-[11px] tabular-nums text-white/40">{ui(total)}</span>
                </button>
              );
            })}
          </nav>
        </div>
        <nav aria-label={ui("Filtres")} className="section-menu-bar mt-3 md:hidden">
          {FILTERS.map((entry) => {
            const active = filter === entry.id;
            const total = projected ? (entry.id==="all"?projected.total+additions.length:(projected.counts[entry.id]??0)+additions.filter(x=>x.kind===entry.id).length) : entry.id === "all" ? items.length : items.filter((item) => item.kind === entry.id).length;
            const Icon = FILTER_ICONS[entry.id];
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setFilter(active && entry.id !== "all" ? "all" : entry.id)}
                className={[
                  "inline-flex min-h-10 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] transition-colors",
                  active ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/10 hover:text-white",
                ].join(" ")}
              >
                <Icon aria-hidden className="h-3.5 w-3.5 shrink-0 opacity-70" />
                <span>{ui(entry.label)}</span>
                <span className="text-[11px] tabular-nums text-white/40">{ui(total)}</span>
              </button>
            );
          })}
        </nav>
      </aside>
      <SectionDock label={ui("Filtres Lights")}>
        {FILTERS.map((entry) => {
          const active = filter === entry.id;
          return (
            <button
              key={entry.id}
              type="button"
              className={`dock-pill${active ? " is-on" : ""}`}
              aria-pressed={active}
              onClick={() => setFilter(active && entry.id !== "all" ? "all" : entry.id)}
            >
              <span>{ui(entry.label)}</span>
            </button>
          );
        })}
      </SectionDock>
      <section className="min-w-0">
      <div data-site-tools-slot className="site-tools-slot section-site-tools" />
      {editMode && <LightComposer />}

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-8 text-sm text-zinc-300">{ui(" Rien dans ce filtre pour l’instant. ")}</p>
      ) : (
        <ol className="grid gap-4">
          {(focusId ? items.filter(item=>item.id===focusId) : visible).map((item, index) => {
            const face = item.kind === "image" || item.kind === "video" || item.kind === "instagram";
            return (
              <Fragment key={item.id}>
              <li id={item.id} className={`overflow-hidden rounded-2xl border border-white/12 bg-black/30${focusId ? "" : " cursor-pointer"}`} onClick={focusId ? undefined : openCardSurface}>
                {item.kind === "x" && item.mediaUrl ? (
                  <XEmbed url={item.mediaUrl} className="rounded-none border-0" />
                ) : face && (
                  <div className={`bg-black ${frameClass(item.kind, item.ratio)}`}>
                    <MediaFace priority={index < 2} item={item} open={openId === item.id} onOpen={() => setOpenId(item.id)} />
                  </div>
                )}
                <div className="px-3.5 py-3">
                  <div className="mb-1 flex items-center justify-between gap-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
                    <span>{item.source ?? (item.kind === "quote" ? "Citation" : item.kind === "x" ? "X" : item.kind === "instagram" ? "Instagram" : "Lights")}</span>
                    <span className="font-medium normal-case tracking-normal">{ui(formatDate(item.date,language))}</span>
                  </div>
                  {item.kind === "quote" ? (
                    <QuoteBody item={item} />
                  ) : item.text ? (
                    <p className="text-sm leading-6 text-zinc-100">{ui(item.text)}</p>
                  ) : null}
                  <LightActions
                    reactId={item.ownId ?? articleId(item.href)}
                    shareUrl={shareUrlOf(item)}
                    title={ui(item.text || "Lights")}
                    text={item.text}
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    {item.href && item.id.startsWith("v2-") ? <a href={item.href} className="text-[11px] font-medium text-zinc-300 underline-offset-2 hover:text-white hover:underline">{ui(" Ouvrir l’article ")}</a> : item.href ? (
                      <Link href={item.href} className="text-[11px] font-medium text-zinc-300 underline-offset-2 hover:text-white hover:underline">{ui(" Ouvrir l’article ")}</Link>
                    ) : <span />}
                    {!focusId && <Link href={`/lights/${encodeURIComponent(item.id)}`} data-card-primary className="text-[11px] text-zinc-400 hover:text-white" aria-label={ui("Ouvrir la publication")}>{ui("Ouvrir")}</Link>}
                    {editMode && item.ownId && item.kind === "quote" && (
                      <QuoteEditor item={item} onSave={(partial) => updateLightNote(item.ownId!, partial)} />
                    )}
                    {editMode && item.ownId && (item.kind === "image" || item.kind === "video") && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {RATIOS.map((entry) => (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => updateLightNote(item.ownId!, { ratio: entry.id })}
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${item.ratio === entry.id ? "border-white/50 bg-white text-zinc-950" : "border-white/15 text-zinc-300"}`}
                          >
                            {ui(entry.label)}
                          </button>
                        ))}
                      </div>
                    )}
                    {editMode && item.ownId && (
                      <button type="button" onClick={() => { setEmbedId(item.id); setEmbedNote(""); }} className="text-[11px] font-semibold text-cyan-100">{ui(" Intégrer dans un article ")}</button>
                    )}
                    {editMode && item.ownId && (
                      <button type="button" onClick={() => removeLightNote(item.ownId!)} className="inline-flex items-center gap-1 text-[11px] text-red-200" title={ui("Retirer")}>
                        <Trash2 className="h-3.5 w-3.5" />{ui(" Retirer ")}</button>
                    )}
                  </div>
                </div>
              </li>
              {!focusId && !editMode && index < visible.length - 1 && (index === 1 || (index > 1 && (index - 1) % 5 === 0) || (visible.length === 2 && index === 0)) && <li><UniversesWidget current="lights" /></li>}
              </Fragment>
            );
          })}
        </ol>
      )}
      {process.env.NEXT_PUBLIC_V2_FEEDS==="1"&&!editMode&&<div ref={v2End} aria-hidden="true" />}
      {more && <div ref={marker} aria-busy="true" />}
      {failed && <button type="button" onClick={()=>setFailed(false)}>{ui("Réessayer")}</button>}
      {embedNote && <p className="mt-4 text-sm text-cyan-100">{ui(embedNote)}</p>}
      {embedding && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/70 p-3 sm:items-center sm:justify-center">
          <div className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-zinc-950 p-4" role="dialog" aria-labelledby="embed-title">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="embed-title" className="text-lg font-semibold text-white">{ui("Intégrer dans un article")}</h2>
              <button type="button" onClick={() => setEmbedId(null)} className="text-sm text-zinc-300">{ui("Fermer")}</button>
            </div>
            {articles.length === 0 ? (
              <p className="text-sm text-zinc-300">{ui("Aucun article pour l’instant.")}</p>
            ) : (
              <ul className="grid gap-2">
                {articles.map((post) => (
                  <li key={post.id}>
                    <button
                      type="button"
                      onClick={() => placeInArticle(post.id)}
                      className="flex w-full flex-col items-start rounded-xl border border-white/15 px-3 py-3 text-left"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-100/80">
                        {ui(post.universe === "air" ? "Air" : "Notes")}
                      </span>
                      <span className="text-sm text-white">{l(post.title).trim() || "Sans titre"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      </section>
    </div>
  );
}
