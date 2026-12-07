"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";
import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import type { FeaturedEmbed } from "@/lib/types";
import { normalizeFeaturedEmbed } from "@/lib/featured-embed";
import { XEmbed } from "@/components/projects/XEmbed";
import { WorkInProgress } from "@/components/media/WorkInProgress";
import { displayImageUrl } from "@/lib/display-image";
import { isVercelBlobUrl } from "@/lib/blob-upload";
import { vimeoEmbedUrl, vimeoThumb, vimeoVideo } from "@/lib/utils";

function isBlockedMedia(url: string | null | undefined) {
  if (!url) return false;
  return isVercelBlobUrl(url) || url.includes("blob.vercel-storage.com") || url.includes("/api/media/blob");
}

function ViewportYouTube({ id, title, autoplay }: {
  id: string;
  title: string;
  autoplay: boolean;
}) {
  const ui = useEditionCopy();
  const host = useRef<HTMLDivElement>(null);
  const [visibleRatio, setVisibleRatio] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) {
      setVisibleRatio(1);
      return;
    }
    const observer = new IntersectionObserver(
      entries => setVisibleRatio(entries[0]?.intersectionRatio ?? 0),
      { threshold: [0, 0.01, 0.6, 1] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReduceMotion(motion.matches);
    updateMotion();
    motion.addEventListener("change", updateMotion);
    return () => motion.removeEventListener("change", updateMotion);
  }, []);

  useEffect(() => {
    if (autoplay && !reduceMotion && visibleRatio >= 0.6) setStarted(true);
  }, [autoplay, reduceMotion, visibleRatio]);

  return (
    <div ref={host} className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black">
      {started ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1&autoplay=1&mute=1&controls=1`}
          title={ui(title || "Vidéo YouTube")}
          className="absolute inset-0 h-full w-full border-0"
          loading="eager"
          allow="autoplay; accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          onClick={() => setStarted(true)}
          aria-label={ui("Lire la vidéo YouTube sans le son")}
          className="group absolute inset-0 flex h-full w-full items-center justify-center overflow-hidden bg-black text-white"
        >
          <img
            src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-70"
          />
          <span className="relative flex h-14 w-20 items-center justify-center rounded-2xl bg-red-600 shadow-xl transition-transform group-hover:scale-105">
            <Play className="h-7 w-7 fill-white" aria-hidden="true" />
          </span>
          <span className="sr-only">{ui("Vidéo silencieuse au démarrage, son activable dans le lecteur")}</span>
        </button>
      )}
    </div>
  );
}

function ViewportVimeo({ url, title, autoplay }: { url: string; title: string; autoplay: boolean }) {
  const ui = useEditionCopy();
  const host = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  const thumb = vimeoThumb(url);
  const src = vimeoEmbedUrl(url, true);

  useEffect(() => {
    const element = host.current;
    if (!element || !autoplay || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if ((entries[0]?.intersectionRatio ?? 0) >= 0.6) setStarted(true);
      },
      { threshold: [0, 0.6, 1] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [autoplay]);

  return (
    <div ref={host} className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black">
      {started && src ? (
        <iframe
          src={src}
          title={ui(title || "Vidéo Vimeo")}
          className="absolute inset-0 h-full w-full border-0"
          loading="eager"
          allow="autoplay; fullscreen; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setStarted(true)} aria-label={ui("Lire la vidéo Vimeo")} className="group absolute inset-0 flex h-full w-full items-center justify-center bg-black text-white">
          {thumb && <img src={thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-70" />}
          <span className="relative flex h-14 w-20 items-center justify-center rounded-2xl bg-[#1ab7ea] shadow-xl transition-transform group-hover:scale-105">
            <Play className="h-7 w-7 fill-white" aria-hidden="true" />
          </span>
        </button>
      )}
    </div>
  );
}

function SimpleVideoPlayer({ url, title, poster }: { url: string; title: string; poster?: string }) {
  const ui = useEditionCopy();
  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black">
      <video
        src={url}
        poster={poster}
        controls
        preload={poster ? "none" : "metadata"}
        playsInline
        className="absolute inset-0 h-full w-full object-contain"
        title={ui(title || "Vidéo")}
      >{ui(" Votre navigateur ne supporte pas la lecture vidéo. ")}</video>
    </div>
  );
}

export function FeaturedMedia({ media, title, autoplay = true }: {
  media: FeaturedEmbed | null | undefined;
  title: string;
  autoplay?: boolean;
}) {
  const ui = useEditionCopy();
  const featured = normalizeFeaturedEmbed(media);
  if (!featured) return null;

  if (featured.type === "image") {
    if (isBlockedMedia(featured.url)) {
      return <WorkInProgress className="aspect-video max-h-[420px] w-full rounded-2xl" />;
    }
    return <div className="relative aspect-video w-full max-h-[420px] overflow-hidden rounded-2xl border border-white/10 bg-black/30">
      <img src={displayImageUrl(featured.url, 1200)} alt={ui(title || "Image intégrée")} loading="eager" decoding="async"
        className="absolute inset-0 h-full w-full object-cover object-center" />
    </div>;
  }
  if (featured.type === "x") {
    return (
      <div className="w-full">
        <XEmbed url={featured.url} title={ui(title || "Post X")} />
      </div>
    );
  }
  if (featured.type === "vimeo") {
    const video = vimeoVideo(featured.url);
    return video ? <ViewportVimeo key={video.id} url={featured.url} title={ui(title)} autoplay={autoplay} /> : null;
  }
  if (featured.type === "video") {
    return <SimpleVideoPlayer url={featured.url} title={ui(title)} poster={featured.posterUrl} />;
  }
  const id = new URL(featured.url).searchParams.get("v");
  return id ? <ViewportYouTube key={id} id={id} title={ui(title)} autoplay={autoplay} /> : null;
}
