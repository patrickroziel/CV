"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import { useLayoutEffect, useMemo, useRef } from "react";
import { RichHtml } from "@/components/shared/RichHtml";
import { InternalPublicationCard } from "@/components/shared/InternalPublicationCard";
import { legacyInternalPublicationPost } from "@/lib/internal-publication";
import { useOptionalPortfolio } from "@/components/providers/PortfolioProvider";

/**
 * Compact editorial aside. Short texts stay in the article flow.
 * Only an unusually long block scrolls, and it never prints a scroll instruction.
 */
export function ScrollableTextMedia({ title, body, format }: { title: string; body: string; format?: "rich" }) {
  const ui = useEditionCopy();
  const bodyRef = useRef<HTMLDivElement>(null);
  const label = title.trim();
  const portfolio = useOptionalPortfolio();
  const linkedPost = useMemo(() => {
    if (format !== "rich" || !portfolio) return null;
    return legacyInternalPublicationPost(title, body, portfolio.data.socialPosts ?? [], portfolio.locale, portfolio.l);
  }, [body, format, portfolio?.data.socialPosts, portfolio?.locale, title]);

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

  if (linkedPost) return <InternalPublicationCard post={linkedPost} />;

  return (
    <figure className="text-media-card">
      <div ref={bodyRef} className="scrollable-text-media__body">
        {label ? <p className="text-media-card__title">{ui(label)}</p> : null}
        {format === "rich" ? (
          <RichHtml html={body} className="text-media-card__copy min-w-0 break-words [&_p]:whitespace-pre-wrap" />
        ) : (
          <div className="text-media-card__copy whitespace-pre-wrap break-words">{ui(body)}</div>
        )}
      </div>
    </figure>
  );
}
