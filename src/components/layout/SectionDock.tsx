"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Tablet and up: the in-flow chip bar is hidden, so the same actions move to the bottom dock. */
export function useDockSlot(enabled = true) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!enabled) {
      setSlot(null);
      return;
    }
    const media = window.matchMedia("(min-width: 768px)");
    const sync = () => {
      setSlot(media.matches ? document.getElementById("bottom-nav-slot") : null);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [enabled]);

  return slot;
}

export function SectionDock({ label, children, desktopHidden = false }: { label: string; children: ReactNode; desktopHidden?: boolean }) {
  const ui = useEditionCopy();
  const slot = useDockSlot();
  if (!slot) return null;
  return createPortal(
    <nav className={`air-float-bar section-dock${desktopHidden ? " notes-mobile-dock" : ""}`} aria-label={ui(label)}>
      {ui(children)}
    </nav>,
    slot,
  );
}
