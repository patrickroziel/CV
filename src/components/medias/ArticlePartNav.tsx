"use client";
import { chapterNavigation } from "@/lib/chapter-navigation";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, ChevronDown } from "lucide-react";
import Link, { useEditionLanguage } from "@/components/i18n/EditionLink";
import type { ArticleSection } from "@/lib/article-parts";

type Section = "air" | "notes";
type NavProps = { parts: ArticleSection[]; tone: Section; book?: boolean; polish?: boolean };

function SectionLabel({ part, compact = false }: { part: ArticleSection; compact?: boolean }) {
  return <>
    <span className="section-badge" aria-hidden="true" translate="no">{part.number}</span>
    <span className={compact ? "sr-only" : "section-label"}>{part.label}</span>
  </>;
}

export function CardPartNav({ parts, tone, path, book }: NavProps & { path: string }) {
  const language = useEditionLanguage();
  const english = language === "en-US";
  if (!parts.length) return null;
  const label = book ? chapterNavigation(language).sections : english ? "Article sections" : "Sous-parties de l’article";
  return <details className="card-section-index" data-section-tone={tone}>
    <summary><ChevronDown size={14} aria-hidden />{label} ({parts.length})</summary>
    <nav className="article-section-nav" aria-label={label}>
      {parts.map(part => <Link key={part.id} href={path + "#" + part.id} className="section-link" prefetch={false}>
        <SectionLabel part={part} />
      </Link>)}
    </nav>
  </details>;
}

export function ArticlePartNav({ parts, tone, current, topAnchor, book, polish }: NavProps & { current?: string | null; topAnchor?: string }) {
  const language = useEditionLanguage();
  const english = language === "en-US";
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!topAnchor || !current || !nav.current) return;
    const strip = nav.current;
    const reveal = () => {
      const link = strip.querySelector('[aria-current="location"]')?.getBoundingClientRect();
      const viewport = strip.getBoundingClientRect();
      if (!link) return;
      const delta = Math.min(0, link.left - viewport.left) + Math.max(0, link.right - viewport.right);
      if (delta) strip.scrollBy({ left: delta, behavior: "instant" });
    };
    reveal();
    window.addEventListener("resize", reveal);
    return () => window.removeEventListener("resize", reveal);
  }, [topAnchor, current]);
  if (!parts.length) return null;
  const chapter = book ? chapterNavigation(polish ? "pl" : language) : undefined;
  const top = chapter?.top ?? (english ? "Back to the article title" : "Revenir au titre de l’article");
  return <nav ref={nav} className="article-section-nav" data-section-tone={tone}
    aria-label={chapter?.sections ?? (english ? "Article sections" : "Sous-parties de l’article")}>
    {topAnchor && <a className="section-link section-up" href={`#${topAnchor}`} aria-label={top} title={top}>
      <ArrowUp size={17} aria-hidden />
    </a>}
    {parts.map(part => <a key={part.id} href={`#${part.id}`} className="section-link" title={part.label}
      aria-current={current === part.id ? "location" : undefined}>
      <SectionLabel part={part} compact={Boolean(topAnchor) && part.id !== current} />
    </a>)}
  </nav>;
}

export function ReadingTitle({ anchorId, title, subtitle = "", parts, tone = "air", book, polish }: {
  anchorId: string; title: string; subtitle?: string; parts: ArticleSection[]; tone?: Section; book?: boolean; polish?: boolean;
}) {
  const [shown, setShown] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const sticky = bar.current;
    const article = document.getElementById(anchorId)?.closest("article");
    if (!shown || !sticky || !article) return;
    const measure = () => {
      const offset = `${Math.ceil(sticky.getBoundingClientRect().bottom) + 12}px`;
      if (article.style.getPropertyValue("--section-scroll-offset") !== offset)
        article.style.setProperty("--section-scroll-offset", offset);
    };
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(sticky);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      article.style.removeProperty("--section-scroll-offset");
    };
  }, [anchorId, shown]);
  useEffect(() => {
    const titleEl = document.getElementById(anchorId);
    const article = titleEl?.closest("article");
    if (!titleEl || !article) return;
    const headings = parts.map(part => document.getElementById(part.id));
    const onScroll = () => {
      const visible = titleEl.getBoundingClientRect().bottom < 72 && article.getBoundingClientRect().bottom > 180;
      setShown(visible);
      if (!visible) return;
      const marker = Math.max(window.innerHeight * 0.42, (bar.current?.getBoundingClientRect().bottom ?? 0) + 6);
      setActive(headings.findLast(el => el && el.getBoundingClientRect().top <= marker)?.id ?? null);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [anchorId, parts]);
  if (!shown || !title.trim()) return null;
  return createPortal(
    <div ref={bar} className="reading-title">
      <div className="reading-pill">
        <p className="reading-title-main">{title}</p>
        {subtitle.trim() ? <p className="reading-title-sub">{subtitle.trim()}</p> : null}
        <ArticlePartNav book={book} polish={polish} parts={parts} tone={tone} current={active} topAnchor={anchorId} />
      </div>
    </div>,
    document.body,
  );
}
