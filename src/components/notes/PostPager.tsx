"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import Link from "@/components/i18n/EditionLink";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { PostEditButton } from "@/components/medias/PostEditButton";
import { DockReactions, DockShare } from "@/components/medias/PostActions";
import { compareBookChapters } from "@/lib/book-order";
import { scopeRubricOf, scopeCollectionOf, ordinalPost } from "@/lib/scope";
import { coercePostCategory } from "@/lib/post-taxonomy";
import type { SocialPost } from "@/lib/types";

function sortPosts(posts: SocialPost[]) {
  return [...posts].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return (b.date || "").localeCompare(a.date || "");
  });
}

export function PostPager({
  postId,
  universe,
  seedPosts = [],
  tone = "dark",
  placement = "footer",
  extra,
  reactions,
}: {
  postId: string;
  universe: "notes" | "air";
  seedPosts?: SocialPost[];
  tone?: "dark" | "light";
  placement?: "footer" | "pills" | "desktop";
  extra?: ReactNode;
  reactions?: ReactNode;
}) {
  const ui = useEditionCopy();
  const { data, editMode, l, isHydrated } = usePortfolio();
  const posts = useMemo(() => {
    const source = !isHydrated && seedPosts.length ? seedPosts : (data.socialPosts ?? []);
    const list = sortPosts(source.filter((post) => {
      const inUniverse = universe === "air" ? post.universe === "air" : post.universe !== "air";
      return inUniverse && (editMode || post.visible !== false);
    }));
    const current = list.find((post) => post.id === postId);
    if (current && coercePostCategory(current) === "Livre") {
      return list.filter((post) => coercePostCategory(post) === "Livre").sort(compareBookChapters);
    }
    if (current && (placement === "desktop" || universe === "air")) {
      if (universe === "notes") return list.filter(post => coercePostCategory(post) === coercePostCategory(current));
      const collection = scopeCollectionOf(current);
      if (collection) return list.filter(post => scopeCollectionOf(post) === collection).sort(ordinalPost);
      const rubric = scopeRubricOf(current);
      if (rubric) return list.filter(post => scopeRubricOf(post) === rubric);
    }
    return list;
  }, [data.socialPosts, editMode, isHydrated, seedPosts, universe, placement, postId]);

  const index = posts.findIndex((post) => post.id === postId);
  const previous = index > 0 ? posts[index - 1] : null;
  const next = index >= 0 && index < posts.length - 1 ? posts[index + 1] : null;
  const home = universe === "air" ? "/air" : placement === "pills" ? "/notes" : "/";
  const href = (id: string) => (universe === "air" ? `/air/${id}` : `/notes/${id}`);
  const light = tone === "light";

  const side = light
    ? "border-slate-900/10 bg-white/75 text-slate-800 hover:bg-white"
    : "border-white/10 bg-black/25 text-zinc-200 hover:bg-white/[0.06] hover:text-white";
  const idle = light
    ? "border-slate-900/10 bg-white/40 text-slate-500"
    : "border-white/10 bg-black/15 text-zinc-500";
  const homeClass = light
    ? "border-sky-900/15 bg-white text-slate-950 shadow-sm hover:bg-sky-50"
    : "border-cyan-300/25 bg-cyan-400/10 text-cyan-50 hover:bg-cyan-400/20";

  function label(post: SocialPost) {
    return l(post.title).trim() || "Sans titre";
  }

  function Side({
    post,
    direction,
  }: {
    post: SocialPost | null;
    direction: "previous" | "next";
  }) {
  const ui = useEditionCopy();
    const forward = direction === "next";
    const caption = forward ? "Suivant" : "Précédent";
    const className = `flex min-h-16 min-w-0 items-center gap-2 rounded-2xl border p-3 text-left transition sm:min-h-[4.5rem] sm:p-4 ${post ? side : `${idle} pointer-events-none`}`;
    const body = (
      <>
        {!forward ? <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden /> : null}
        <span className={`min-w-0 flex-1 ${forward ? "text-right" : ""}`}>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] opacity-70">{ui(caption)}</span>
          <span className="mt-1 block line-clamp-2 text-sm font-medium leading-snug">
            {ui(post ? label(post) : "—")}
          </span>
        </span>
        {forward ? <ChevronRight className="h-4 w-4 shrink-0" aria-hidden /> : null}
      </>
    );
    if (!post) return <span className={className} aria-hidden="true">{ui(body)}</span>;
    return (
      <Link href={href(post.id)} className={className} aria-label={ui(`${caption} : ${label(post)}`)}>
        {ui(body)}
      </Link>
    );
  }

  if (placement === "desktop") {
    return <nav className="reader-desktop-pager no-print" aria-label={ui("Navigation entre les publications")}>
      {previous && <Link href={href(previous.id)} className="reader-desktop-arrow" data-direction="previous" title={ui(label(previous))} aria-label={ui(`Précédent : ${label(previous)}`)}><ChevronLeft className="h-5 w-5" aria-hidden /></Link>}
      {next && <Link href={href(next.id)} className="reader-desktop-arrow" data-direction="next" title={ui(label(next))} aria-label={ui(`Suivant : ${label(next)}`)}><ChevronRight className="h-5 w-5" aria-hidden /></Link>}
    </nav>;
  }

  if (placement === "pills") {
    return (
      <>
        <Link href={home} className="dock-pill">{ui("Retour")}</Link>
        {ui(reactions)}
        {ui(extra)}
        <nav className="no-print flex shrink-0 items-center gap-1.5" aria-label={ui("Navigation entre les publications")}>
          {previous ? (
            <Link href={href(previous.id)} className="dock-icon" aria-label={ui(`Précédent : ${label(previous)}`)} title={ui(label(previous))}>
              <ChevronLeft aria-hidden />
            </Link>
          ) : (
            <span className="dock-icon is-idle" aria-hidden="true"><ChevronLeft aria-hidden /></span>
          )}
          {next ? (
            <Link href={href(next.id)} className="dock-icon" aria-label={ui(`Suivant : ${label(next)}`)} title={ui(label(next))}>
              <ChevronRight aria-hidden />
            </Link>
          ) : (
            <span className="dock-icon is-idle" aria-hidden="true"><ChevronRight aria-hidden /></span>
          )}
        </nav>
      </>
    );
  }

  return (
    <nav className="no-print mt-6 grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3" aria-label={ui("Navigation entre les publications")}>
      <Link
        href={home}
        className={`col-span-2 inline-flex min-h-11 items-center justify-center rounded-2xl border px-4 text-sm font-semibold transition sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:px-5 ${homeClass}`}
      >{ui(" Page principale ")}</Link>
      <div className="min-w-0 sm:col-start-1 sm:row-start-1">
        <Side post={previous} direction="previous" />
      </div>
      <div className="min-w-0 sm:col-start-3 sm:row-start-1">
        <Side post={next} direction="next" />
      </div>
    </nav>
  );
}

const notesEditClass = "dock-icon text-[0px] [&_svg]:h-3.5 [&_svg]:w-3.5";

export function NotesBottomNav({ post, seedPosts = [] }: { post: SocialPost; seedPosts?: SocialPost[] }) {
  const ui = useEditionCopy();
  const { l } = usePortfolio();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setSlot(document.getElementById("bottom-nav-slot"));
  }, [post.id]);
  if (!slot) return null;
  return createPortal(
    <div className="air-float-bar reader-mobile-dock">
      <PostPager
        postId={post.id}
        universe="notes"
        seedPosts={seedPosts}
        placement="pills"
        reactions={
          <>
            <DockReactions postId={post.id} />
            <DockShare postId={post.id} sharePath="/notes" title={ui(l(post.title))} />
          </>
        }
        extra={<PostEditButton post={post} universe="notes" className={notesEditClass} />}
      />
    </div>,
    slot,
  );
}
