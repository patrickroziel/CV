"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import EditionLink from "@/components/i18n/EditionLink";
import { previewFromPublication } from "@/lib/internal-publication";
import { useOptionalPortfolio } from "@/components/providers/PortfolioProvider";
import type { SocialPost } from "@/lib/types";

/** A public Notes/Scope preview, rendered only from the public post record. */
export function InternalPublicationCard({ post }: { post: SocialPost }) {
  const ui = useEditionCopy();
  const portfolio = useOptionalPortfolio();
  const locale = portfolio?.locale ?? "fr";
  const preview = previewFromPublication(post, locale, portfolio ? portfolio.l : undefined);
  return (
    <figure className="rich-link-card rich-link-card--internal" data-universe={preview.universe}>
      <EditionLink href={new URL(preview.url).pathname} aria-label={ui(preview.title)}>
        {preview.image ? <img className="rich-link-card-img" src={preview.image} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : null}
        <span className="rich-link-card-copy">
          <span className="rich-link-card-title">{ui(preview.title)}</span>
          {preview.subtitle ? <span className="rich-link-card-desc">{ui(preview.subtitle)}</span> : null}
        </span>
      </EditionLink>
    </figure>
  );
}
