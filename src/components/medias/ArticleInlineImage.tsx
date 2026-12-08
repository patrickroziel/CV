"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { displayImageUrl } from "@/lib/display-image";

/** Body illustration: natural ratio, no crop, tap to read the full graphic. */
export function ArticleInlineImage({ src, alt }: { src: string; alt: string }) {
  const ui = useEditionCopy();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", onKey); };
  }, [open]);
  return <>
    <button type="button" onClick={() => setOpen(true)} aria-label={ui(`Agrandir : ${alt}`)} className="block w-full max-w-full cursor-zoom-in border-0 bg-transparent p-0 text-left">
      <img src={displayImageUrl(src, 1200)} alt={ui(alt)} loading="lazy" decoding="async" className="block h-auto w-full max-w-full rounded-2xl border border-white/10 object-contain" />
    </button>
    {open ? createPortal(
      <div className="fixed inset-0 z-[100] overflow-auto overscroll-contain bg-black/92 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]" role="dialog" aria-modal="true" aria-label={ui(alt)} onClick={() => setOpen(false)}>
        <button type="button" className="sticky top-0 z-[1] mb-3 rounded-full border border-white/20 bg-black/70 px-4 py-2 text-sm text-white" onClick={() => setOpen(false)}>{ui("Fermer")}</button>
        <img src={displayImageUrl(src, 1600)} alt={ui(alt)} decoding="async" onClick={(event) => event.stopPropagation()} className="mx-auto block h-auto w-full max-w-5xl rounded-xl object-contain" />
      </div>,
      document.body,
    ) : null}
  </>;
}
