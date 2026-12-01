"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowUp } from "lucide-react";
import { stampPartHeadings } from "@/lib/article-parts";

type Part = { id: string; label: string; n: number };

export function notePartAnchor(postId: string, index: number) {
  return `part-${index}-note-body-${postId}`;
}

export function stampNotePartAnchors(html: string, postId: string) {
  return stampPartHeadings(html, (index) => notePartAnchor(postId, index));
}

export function notePartTitles(html: string) {
  const titles: { label: string; index: number }[] = [];
  const pattern = /<h2\b[^>]*>([\s\S]*?)<\/h2>/gi;
  let index = 0;
  for (const match of html.matchAll(pattern)) {
    const text = (match[1] ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (text && text.toLocaleLowerCase("fr") !== "titre de la partie") titles.push({ label: text, index });
    index += 1;
  }
  return titles;
}

export function ArticlePartNav({ targetId, tone = "air", allParts = false }: { targetId: string; tone?: "air" | "notes"; allParts?: boolean }) {
  const [parts, setParts] = useState<Part[]>([]);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const openedAt = useRef<number | null>(null);

  useEffect(() => {
    const root = document.getElementById(targetId);
    if (!root) return;
    const heads = Array.from(root.querySelectorAll<HTMLElement>("h2"));
    heads.forEach((el, index) => {
      if (!el.id) el.id = `part-${index}-${targetId}`;
    });
    const next = heads
      .map((el, index) => ({
        id: el.id,
        n: index + 1,
        label: (el.textContent || "").replace(/\s+/g, " ").trim(),
      }))
      .filter((part) => part.label && part.label.toLocaleLowerCase("fr") !== "titre de la partie");
    const pick = () => {
      if (!allParts && openedAt.current != null && window.scrollY > openedAt.current + 24) {
        openedAt.current = null;
        setOpenedId(null);
      }
      const bar = document.querySelector(".reading-title");
      const line = bar instanceof HTMLElement ? bar.getBoundingClientRect().bottom + 6 : 110;
      if (allParts) {
        const marker = Math.max(line, window.innerHeight * 0.42);
        let active: string | null = null;
        for (const part of next) {
          const el = document.getElementById(part.id);
          if (el && el.getBoundingClientRect().top <= marker) active = part.id;
        }
        setCurrentId(active);
        setParts((current) => (
          current.length === next.length && current.every((part, index) => part.id === next[index]?.id) ? current : next
        ));
        return;
      }
      const passed = next.filter((part) => {
        const el = document.getElementById(part.id);
        return el ? el.getBoundingClientRect().top < line : false;
      });
      setParts((current) => {
        if (current.length === passed.length && current.every((part, index) => part.id === passed[index]?.id)) return current;
        return passed;
      });
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
    };
  }, [targetId, allParts]);

  const current = allParts ? parts.find((part) => part.id === currentId) ?? null : parts[parts.length - 1];
  if (!parts.length) return null;
  if (!allParts && !current) return null;
  const beforeFirst = allParts && !current;
  const shown = beforeFirst ? null : (allParts ? current : (parts.find((part) => part.id === openedId) ?? current));
  const jump = (id: string) => (event: MouseEvent) => {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const toTop = (event: MouseEvent) => {
    event.preventDefault();
    const root = document.getElementById(targetId);
    const title = root?.closest("article")?.querySelector("h1");
    (title ?? root)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className={tone === "notes" ? "notes-part-stack" : "air-part-stack"}>
      <div className="air-part-line">
        {beforeFirst ? (
          <a href={`#${targetId}`} className="air-part-dot air-part-up" title="Haut de l’article" aria-label="Haut de l’article" onClick={toTop}>
            <ArrowUp aria-hidden strokeWidth={2.4} />
          </a>
        ) : null}
        {parts.map((part) => beforeFirst && part.n === 1 ? null : part.id === shown?.id ? (
          <a
            key={part.id}
            href={`#${part.id}`}
            title={`Partie ${part.n}. ${part.label}`}
            className={["air-part-float", "is-current", tone === "notes" ? "is-notes" : ""].filter(Boolean).join(" ")}
            onClick={jump(part.id)}
          >
            <span className="air-part-num">{part.n}</span>
            <span className="air-part-name">{part.label}</span>
          </a>
        ) : (
          <a
            key={part.id}
            href={`#${part.id}`}
            className="air-part-dot"
            title={`Partie ${part.n}. ${part.label}`}
            onClick={allParts ? jump(part.id) : (event) => {
              event.preventDefault();
              openedAt.current = window.scrollY;
              setOpenedId(part.id);
            }}
          >
            {part.n}
          </a>
        ))}
      </div>
    </div>
  );
}

export function ReadingTitle({ anchorId, title, subtitle = "", targetId, tone = "air", allParts = false }: { anchorId: string; title: string; subtitle?: string; targetId: string; tone?: "air" | "notes"; allParts?: boolean }) {
  const [shown, setShown] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    const onScroll = () => {
      const titleEl = document.getElementById(anchorId);
      const article = titleEl?.closest("article");
      if (!titleEl || !(article instanceof HTMLElement)) return;
      const titleGone = titleEl.getBoundingClientRect().bottom < 72;
      const stillInArticle = article.getBoundingClientRect().bottom > 180;
      setShown(titleGone && stillInArticle);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [anchorId]);
  if (!mounted || !shown || !title.trim()) return null;
  return createPortal(
    <div className="reading-title">
      <div className="reading-pill">
        <p className="reading-title-main">{title}</p>
        {subtitle.trim() ? <p className="reading-title-sub">{subtitle.trim()}</p> : null}
      </div>
      <ArticlePartNav targetId={targetId} tone={tone} allParts={allParts} />
    </div>,
    document.body,
  );
}

export function NotesFloatingStack({ postId, title = "", subtitle = "", allParts = false }: { postId: string; title?: string; subtitle?: string; allParts?: boolean }) {
  return <ReadingTitle anchorId={`note-title-${postId}`} title={title} subtitle={subtitle} targetId={`note-body-${postId}`} tone="notes" allParts={allParts} />;
}
