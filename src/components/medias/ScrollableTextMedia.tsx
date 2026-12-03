"use client";

import { useLayoutEffect, useRef } from "react";
import { RichHtml } from "@/components/shared/RichHtml";

/**
 * Compact editorial aside. Short texts stay in the article flow.
 * Only an unusually long block scrolls, and it never prints a scroll instruction.
 */
export function ScrollableTextMedia({ title, body, format }: { title: string; body: string; format?: "rich" }) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const label = title.trim();

  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const apply = () => {
      const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const capRem = parseFloat(getComputedStyle(el).getPropertyValue("--text-block-cap")) || 36;
      const capped = el.scrollHeight > capRem * root + 1;
      el.classList.toggle("is-capped", capped);
      if (capped) {
        el.tabIndex = 0;
        el.setAttribute("role", "region");
        el.setAttribute("aria-label", label || "Bloc de texte");
      } else {
        el.removeAttribute("tabindex");
        el.removeAttribute("role");
        el.removeAttribute("aria-label");
      }
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, [label, body, format]);

  return (
    <figure className="text-media-card">
      <div ref={bodyRef} className="scrollable-text-media__body">
        {label ? <p className="text-media-card__title">{label}</p> : null}
        {format === "rich" ? (
          <RichHtml html={body} className="text-media-card__copy min-w-0 break-words [&_p]:whitespace-pre-wrap" />
        ) : (
          <div className="text-media-card__copy whitespace-pre-wrap break-words">{body}</div>
        )}
      </div>
    </figure>
  );
}
