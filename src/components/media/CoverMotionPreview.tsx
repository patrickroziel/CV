"use client";

import type { ReactNode } from "react";
import { CoverMotion } from "@/components/media/CoverMotion";
import { InternalPublicationCard } from "@/components/shared/InternalPublicationCard";
import type { SocialPost } from "@/lib/types";

const POSTER = "/demo/cover-motion/poster.jpg";
const LOOP_6 = "/demo/cover-motion/loop-6s.mp4";
const LOOP_10 = "/demo/cover-motion/loop-10s.mp4";

const cardPost = {
  id: "cover-motion-demo",
  universe: "notes",
  title: "Couverture animée",
  subtitle: "La miniature reste une image fixe.",
  description: "Aperçu éditorial.",
  category: "Essais",
  visible: true,
  tags: [],
  date: "2026-12-03",
  bookCoverUrl: "https://media.patrickroziel.com/patrick-roziel/social/1795716073873-IMG_6816.jpeg",
  coverSource: "web",
  coverVideoUrl: "https://media.patrickroziel.com/demo/loop-6s.mp4",
  order: 0,
  youtubeUrl: null,
  fileUrl: null,
  fileKind: null,
  fileName: null,
} as SocialPost;

function Frame({ children, label }: { children: ReactNode; label: string }) {
  return (
    <figure className="min-w-0">
      <div className="relative aspect-[3/2] overflow-hidden rounded-[1.35rem] bg-black/30 sm:aspect-[16/9]">{children}</div>
      <figcaption className="mt-2 text-xs leading-5 text-white/60">{label}</figcaption>
    </figure>
  );
}

/** Isolated comparison. It does not read or write any publication. */
export function CoverMotionPreview() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 text-white">
      <p className="text-[10px] uppercase tracking-[0.22em] text-white/45">Aperçu isolé</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Couverture fixe et couverture animée</h1>
      <p className="mt-3 text-sm leading-6 text-white/70">
        Les deux cadres ont les mêmes proportions. La vidéo de démonstration est un MP4 H.264 silencieux, lu en boucle.
        Aucune publication du site n’est modifiée. Si ton appareil demande moins d’animation, seule l’image fixe apparaît.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Frame label="Image fixe">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={POSTER} alt="" className="h-full w-full object-cover" />
        </Frame>
        <Frame label="Animation de 6 secondes">
          <CoverMotion intent="edit" videoUrl={LOOP_6} posterUrl={POSTER} />
        </Frame>
      </div>
      <div className="mt-4">
        <Frame label="Animation de 10 secondes, même cadre">
          <CoverMotion intent="edit" videoUrl={LOOP_10} posterUrl={POSTER} />
        </Frame>
      </div>
      <h2 className="mt-10 text-lg font-semibold">Fil de plusieurs couvertures</h2>
      <p className="mt-2 text-sm leading-6 text-white/70">
        Deux animations au plus jouent en même temps. Les autres restent sur l’image fixe tant qu’elles ne sont pas assez visibles.
        Hors de l’écran, la lecture s’arrête.
      </p>
      <div className="mt-4 grid gap-4">
        {[0, 1, 2, 3].map((index) => (
          <Frame key={index} label={`Carte ${index + 1}`}>
            <CoverMotion videoUrl={index % 2 === 0 ? LOOP_6 : LOOP_10} posterUrl={POSTER} />
          </Frame>
        ))}
      </div>
      <h2 className="mt-10 text-lg font-semibold">Petit aperçu éditorial</h2>
      <p className="mt-2 mb-4 text-sm leading-6 text-white/70">
        La carte validée ne devient pas une vidéo. Elle garde l’image fixe, même si la publication a une couverture animée.
      </p>
      <div className="max-w-xl">
        <InternalPublicationCard post={cardPost} />
      </div>
    </main>
  );
}
