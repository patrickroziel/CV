"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { displayImageUrl, coverCandidates } from "@/lib/display-image";
import { acquireCoverSlot, browserCanPlayCover, subscribeCoverSlots } from "@/lib/cover-motion";

type Phase = "still" | "playing" | "paused" | "blocked";

function prefersStill() {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return true;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return connection?.saveData === true;
}

/**
 * Silent looping cover. The poster stays in the same box, so nothing shifts
 * while the file loads. No timeline, no centre play button, no fullscreen.
 */
export function CoverMotion({
  videoUrl,
  posterUrl,
  alt = "",
  mediaClassName = "",
  intent = "stage",
  priority = true,
}: {
  videoUrl: string;
  priority?: boolean;
  posterUrl?: string | null;
  alt?: string;
  mediaClassName?: string;
  /** `edit` plays at once so the loop can be checked. `stage` waits until visible. */
  intent?: "stage" | "edit";
}) {
  const ui = useEditionCopy();
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const userPaused = useRef(false);
  const slotRef = useRef<{ release: () => void } | null>(null);
  const startRef = useRef<() => void>(() => {});
  const [visible, setVisible] = useState(intent === "edit");
  const [still, setStill] = useState(false);
  const [phase, setPhase] = useState<Phase>("still");
  const [mounted, setMounted] = useState(false);
  const [unsupported, setUnsupported] = useState(false);

  useEffect(() => {
    setMounted(true);
    setUnsupported(!browserCanPlayCover(videoUrl));
    setStill(prefersStill());
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onMotion = () => setStill(prefersStill());
    motion?.addEventListener?.("change", onMotion);
    return () => motion?.removeEventListener?.("change", onMotion);
  }, [videoUrl]);

  useEffect(() => {
    if (intent === "edit") {
      setVisible(true);
      return;
    }
    const node = rootRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.55)),
      { threshold: [0, 0.55, 1] },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [intent]);

  const canAnimate = mounted && !still && !unsupported;
  const showVideo = canAnimate && (intent === "edit" || visible);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !showVideo) return;
    let cancelled = false;
    // A failed autoplay must not re-enter when another poster releases its slot.
    let blocked = false;
    const dropSlot = () => {
      slotRef.current?.release();
      slotRef.current = null;
    };
    const wantsPlay = () => intent === "edit" || (visible && !userPaused.current && document.visibilityState !== "hidden");
    const start = async () => {
      if (cancelled || blocked || !wantsPlay()) return;
      if (intent !== "edit" && !slotRef.current) {
        const slot = acquireCoverSlot();
        if (!slot) {
          setPhase("still");
          return;
        }
        slotRef.current = slot;
      }
      el.muted = true;
      el.defaultMuted = true;
      el.loop = true;
      el.playsInline = true;
      el.setAttribute("playsinline", "");
      el.setAttribute("webkit-playsinline", "true");
      if (el.getAttribute("src") !== videoUrl) el.setAttribute("src", videoUrl);
      try {
        await el.play();
        if (cancelled || userPaused.current) {
          el.pause();
          return;
        }
        setPhase("playing");
      } catch {
        if (!cancelled) {
          blocked = true;
          dropSlot();
          setPhase("blocked");
        }
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        el.pause();
        if (!userPaused.current) setPhase("paused");
        return;
      }
      void start();
    };
    const unsub = subscribeCoverSlots(() => { if (!slotRef.current) void start(); });
    startRef.current = () => { blocked = false; void start(); };
    document.addEventListener("visibilitychange", onVisibility);
    void start();
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      unsub();
      el.pause();
      dropSlot();
      startRef.current = () => {};
      if (intent !== "edit") {
        el.removeAttribute("src");
        setPhase(userPaused.current ? "paused" : "still");
      }
    };
  }, [showVideo, visible, videoUrl, intent]);

  const poster = posterUrl ? displayImageUrl(posterUrl, 1200) : "";
  const toggle = () => {
    if (phase === "playing") {
      userPaused.current = true;
      videoRef.current?.pause();
      slotRef.current?.release();
      slotRef.current = null;
      setPhase("paused");
      return;
    }
    userPaused.current = false;
    startRef.current();
  };

  return (
    <div ref={rootRef} className="absolute inset-0" data-cover-motion={still ? "still" : phase}>
      {poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} {...coverCandidates(posterUrl!, "100vw")} decoding="async" loading={priority ? "eager" : "lazy"} alt={ui(alt)} className={`absolute inset-0 h-full w-full object-cover object-center ${mediaClassName}`} />
      ) : null}
      {showVideo ? (
        <video
          ref={videoRef}
          className={`cover-motion-video absolute inset-0 h-full w-full object-cover object-center ${phase === "blocked" ? "opacity-0" : ""} ${mediaClassName}`}
          muted
          loop
          playsInline
          preload="none"
          poster={poster || undefined}
          disablePictureInPicture
          controls={false}
          aria-hidden="true"
          onError={() => setPhase("blocked")}
        />
      ) : null}
      {showVideo && phase !== "still" ? (
        <button
          type="button"
          className="cover-motion-toggle"
          aria-pressed={phase === "playing"}
          aria-label={ui(phase === "playing" ? "Mettre l’animation en pause" : "Lire l’animation")}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            toggle();
          }}
        >
          {phase === "playing" ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
        </button>
      ) : null}
    </div>
  );
}
