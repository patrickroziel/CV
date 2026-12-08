"use client";
import { useEditionLanguage } from "@/components/i18n/EditionLink";
import { languageUrl } from "@/lib/editions/urls";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import { previewFromPublication, publicationReadLabel } from "@/lib/internal-publication";
import { useOptionalPortfolio } from "@/components/providers/PortfolioProvider";
import type { SocialPost } from "@/lib/types";

/** A public Notes/Scope preview, rendered only from the public post record. */
export function InternalPublicationCard({ post }: { post: SocialPost }) {
  const ui = useEditionCopy();
  const portfolio = useOptionalPortfolio();
  const language = useEditionLanguage();
  const locale = language === "en-US" ? "en" : language === "fr" ? "fr" : portfolio?.locale ?? "fr";
  const preview = previewFromPublication(post, locale, portfolio ? portfolio.l : undefined);
  const category = ui(preview.category);
  return (
    <figure className="rich-link-card rich-link-card--internal" data-universe={preview.universe}>
      <a href={languageUrl(new URL(preview.url).pathname, language)} aria-label={ui(`${preview.title} — ${preview.host}`)}>
        {preview.image ? <img className="rich-link-card-img" src={preview.image} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : null}
        <span className="rich-link-card-copy">
          <span className="rich-link-card-eyebrow">
            <span className="rich-link-card-host">{ui(preview.host)}</span>
            <span className="rich-link-card-category">{category}</span>
          </span>
          <span className="rich-link-card-title">{ui(preview.title)}</span>
          {preview.description ? <span className="rich-link-card-desc">{ui(preview.description)}</span> : null}
          <span className="rich-link-card-action">{publicationReadLabel(locale, preview.universe)}</span>
        </span>
      </a>
    </figure>
  );
}
