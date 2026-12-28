"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import Link from "@/components/i18n/EditionLink";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";
import { PostRichBody } from "./PostRichBody";
import { CardPartNav } from "./ArticlePartNav";
import { articleBodyId, prepareArticleParts } from "@/lib/article-parts";
import { publicationExcerpt } from "@/lib/publication-excerpt";
import { withNoteCalls, notesForDisplayedBody } from "@/lib/explanatory-notes";
import type { SocialPost } from "@/lib/types";

export function PublicationCardBody({ section, post, html, title, indexOnly = false }: {
  section: "air" | "notes"; post: SocialPost & { previewParts?: import("@/lib/article-parts").ArticleSection[] }; html: string; title: string; indexOnly?: boolean;
}) {
  const { locale } = usePortfolio();
  const ui = useEditionCopy();
  const [expanded, setExpanded] = useState(false);
  const scope = section === "air";
  const path = `/${section}/${post.id}`;
  const article = useMemo(() => post.previewParts ? { html, parts: post.previewParts } : prepareArticleParts(html, articleBodyId(section, post.id), true, indexOnly), [html, section, post.id, post.previewParts, indexOnly]);
  const excerpt = useMemo(() => indexOnly ? null : post.previewParts ? { html, hasMore: false } : publicationExcerpt(article.html, scope ? 420 : 315), [article.html, indexOnly, scope, post.previewParts, html]);
  const expandedHtml = expanded ? withNoteCalls(article.html, notesForDisplayedBody(post, article.html, locale), post.id)
    .replace(/href="#(ex-note-[\w-]+)"/g, `href="${path}#$1"`) : "";
  return <div data-section-tone={section} className="min-w-0">
    {excerpt && <div className={scope ? "scope-excerpt-link" : undefined}>
      {expanded
        ? <PostRichBody html={expandedHtml} inlineMedia={post.inlineMedia} title={title} className="notes-force-white min-w-0 max-w-full [&_*]:max-w-full" />
        : excerpt.html && <PostRichBody html={excerpt.html} title={title} className="publication-excerpt min-w-0 max-w-full" />}
      {scope
        ? <Link href={path} className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-sky-200">
            {ui("Lire l’article ")}<ArrowUpRight className="h-4 w-4" />
          </Link>
        : !expanded && (excerpt.hasMore || Boolean(post.inlineMedia?.length)) &&
          <button type="button" onClick={() => setExpanded(true)} className="mt-3 text-sm font-medium text-cyan-100 hover:text-white">
            {ui(" Lire plus... ")}
          </button>}
    </div>}
    <CardPartNav parts={article.parts} tone={section} path={path} book={indexOnly} />
  </div>;
}
