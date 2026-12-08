"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  FileDown,
  Mail,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { EditGate } from "@/components/shared/EditGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ImageUpload } from "@/components/shared/ImageUpload";
import { ExtraDocumentButtons } from "@/components/shared/ExtraDocumentButtons";
import { GlassCard } from "@/components/glass/GlassCard";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { ShowreelEmbed } from "@/components/shared/ShowreelEmbed";
import { HeroPhotoWaves } from "@/components/sections/hero/HeroPhotoWaves";
import { ProfilePhotoAura } from "@/components/sections/hero/ProfilePhotoAura";
import { createId, printCv } from "@/lib/utils";
import type { HeroBadge, Profile } from "@/lib/types";
import { RichLocalizedField } from "@/components/i18n/RichLocalizedField";
import { RichTextField } from "@/components/i18n/RichTextField";
import { RichHtml } from "@/components/shared/RichHtml";
import {
  getL,
  liftToLocalized,
  type LocalizedString,
} from "@/lib/i18n-content";
import { stripHtml } from "@/lib/sanitize-html";
import { defaultHeroBadgesFromProfile } from "@/lib/storage";
import { WorkShare } from "@/components/work/WorkShare";
import { DEFAULT_EXPERIENCE_BADGE } from "@/lib/types";

export function HeroSection({
  sidebarMode = false,
  showShowreel = true,
  editorOnly = false,
}: {
  sidebarMode?: boolean;
  showShowreel?: boolean;
  /** Edit control only. The public Work rail no longer shows the identity card. */
  editorOnly?: boolean;
} = {}) {
  const ui = useEditionCopy();
  const {
    data,
    updateProfile,
    updateContact,
    isHydrated,
    editMode,
    l,
  } = usePortfolio();
  const { profile, contact: c } = data;
  const [editOpen, setEditOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [draft, setDraft] = useState<Profile>(profile);
  const [heroShowreelLabel, setHeroShowreelLabel] = useState<LocalizedString>(
    liftToLocalized(c.heroShowreelLabel)
  );
  const [heroCvLabel, setHeroCvLabel] = useState<LocalizedString>(
    liftToLocalized(c.heroCvLabel)
  );
  const [showHeroShowreel, setShowHeroShowreel] = useState(c.showHeroShowreel);
  const [showHeroCv, setShowHeroCv] = useState(c.showHeroCv);
  const [showHeroEmail, setShowHeroEmail] = useState(c.showHeroEmail);
  const [heroEmailLabel, setHeroEmailLabel] = useState<LocalizedString>(
    liftToLocalized(c.heroEmailLabel)
  );

  const plainName = stripHtml(profile.name) || profile.name;
  const emailLabelText = l(c.heroEmailLabel);
  const heroBadges: HeroBadge[] =
    profile.heroBadges && profile.heroBadges.length > 0
      ? profile.heroBadges
      : defaultHeroBadgesFromProfile(profile);

  const openEdit = () => {
    setDraft({
      ...profile,
      experienceBadge: liftToLocalized(
        profile.experienceBadge ?? DEFAULT_EXPERIENCE_BADGE
      ),
      heroBadges:
        profile.heroBadges && profile.heroBadges.length > 0
          ? profile.heroBadges.map((b) => ({
              ...b,
              text: liftToLocalized(b.text),
            }))
          : defaultHeroBadgesFromProfile(profile),
      heroFontFamily: "",
    });
    setHeroShowreelLabel(liftToLocalized(c.heroShowreelLabel));
    setHeroCvLabel(liftToLocalized(c.heroCvLabel));
    setShowHeroShowreel(c.showHeroShowreel);
    setShowHeroCv(c.showHeroCv);
    setShowHeroEmail(c.showHeroEmail);
    setHeroEmailLabel(liftToLocalized(c.heroEmailLabel));
    setEditOpen(true);
  };

  const saveProfile = () => {
    const namePlain = stripHtml(draft.name || "").trim() || draft.name;

    updateProfile({
      ...draft,
      name: draft.name?.trim() ? draft.name : namePlain,
      phone: "",
      experienceBadge: draft.experienceBadge ?? DEFAULT_EXPERIENCE_BADGE,
      heroBadges: (draft.heroBadges ?? []).map((b) => ({
        ...b,
        text: liftToLocalized(b.text),
      })),
      heroFontFamily: "",
      age: draft.age ? Number(draft.age) : undefined,
    });

    updateContact({
      heroShowreelLabel: getL(heroShowreelLabel).trim()
        ? heroShowreelLabel
        : "Voir le showreel",
      heroCvLabel: getL(heroCvLabel).trim() ? heroCvLabel : "Télécharger CV",
      showHeroShowreel,
      showHeroCv,
      showHeroPhone: false,
      showHeroEmail,
      heroPhoneLabel: "",
      heroEmailLabel,
      showPhone: false,
      phoneLabel: "",
      phoneValue: "",
      quickContactLinks: (c.quickContactLinks ?? []).filter(
        (link) =>
          link.icon !== "phone" &&
          !String(link.href || "").trim().toLowerCase().startsWith("tel:")
      ),
    });
    setEditOpen(false);
  };

  const handleDownloadCv = () => {
    if (profile.cvUrl) {
      const a = document.createElement("a");
      a.href = profile.cvUrl;
      a.download = `CV-${plainName.replace(/\s+/g, "-")}.pdf`;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.click();
      return;
    }
    printCv();
  };

  const scrollToShowreel = () => {
    document
      .getElementById("showreel")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  if (editorOnly && !editMode) return null;

  if (!isHydrated) {
    if (editorOnly) return null;
    return (
      <section
        id="hero"
        className={sidebarMode ? "relative" : "relative min-h-[70vh] pb-16 pt-28"}
      >
        <div className={sidebarMode ? "space-y-4" : "mx-auto max-w-6xl space-y-6 px-4 sm:px-6"}>
          <div className={sidebarMode ? "h-56 animate-pulse rounded-3xl bg-white/5" : "h-72 animate-pulse rounded-3xl bg-white/5"} />
          {!sidebarMode && <div className="aspect-video animate-pulse rounded-3xl bg-white/5" />}
        </div>
      </section>
    );
  }

  return (
    <section
      id={editorOnly ? undefined : "hero"}
      className={editorOnly ? "relative z-10 mb-3" : sidebarMode ? "relative z-10" : "relative z-10 overflow-hidden pb-12 pt-24 sm:pb-16 sm:pt-28"}
    >
      {editorOnly ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={openEdit}
          className="h-7 gap-1 px-2 text-xs text-zinc-300"
        >
          <Pencil className="h-3 w-3" />{ui(" Modifier le profil ")}</Button>
      ) : (
      <div className={sidebarMode ? "space-y-4" : "mx-auto max-w-6xl space-y-6 px-4 sm:px-6 sm:space-y-8"}>
        {/*
          Shell height = GlassCard content only.
          Media layers are absolute and never set min/max height.
        */}
        <div className={sidebarMode ? "relative isolate w-full" : "relative isolate max-w-xl sm:max-w-2xl"}>
          <GlassCard
            className={
              sidebarMode
                ? "work-hero-card relative z-[1] isolate overflow-hidden p-3.5 sm:p-4"
                : "work-hero-card relative z-[1] isolate overflow-hidden p-5 sm:p-6 lg:p-7"
            }
          >

            {/*
              Référence : photo gauche + infos droite
              Mobile : photo puis textes
            */}
            <div className="relative z-10">
              {/* —— Photo (gauche) —— */}
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="hidden"
              >
                <div className="relative flex items-center justify-center">
                  <div
                    className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-[18rem] w-[18rem] -translate-x-1/2 -translate-y-1/2 sm:h-[20rem] sm:w-[20rem]"
                    aria-hidden
                  >
                    <HeroPhotoWaves mode="photo" />
                  </div>
                  <ProfilePhotoAura
                    photo={profile.photo}
                    name={plainName}
                    className="relative z-10 !mx-0 h-36 w-36 sm:h-44 sm:w-44 lg:h-48 lg:w-48"
                  >
                    <EditGate>
                      <button
                        type="button"
                        onClick={() => setPhotoOpen(true)}
                        className="absolute bottom-1 right-1 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/50 text-zinc-200 shadow-lg backdrop-blur-md transition hover:bg-black/70 hover:text-white"
                        aria-label={ui("Changer la photo")}
                      >
                        <Camera className="h-4 w-4" />
                      </button>
                    </EditGate>
                  </ProfilePhotoAura>
                </div>
              </motion.div>

              {/* —— Infos (droite) —— */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.55,
                  delay: 0.06,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={
                  sidebarMode
                    ? "relative z-10 flex min-w-0 flex-col items-start gap-1.5 text-left"
                    : "relative z-10 flex min-w-0 flex-col items-start gap-2.5 text-left sm:gap-3"
                }
              >
                {editMode && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={openEdit}
                    className="h-7 gap-1 self-start px-2 text-xs text-zinc-400"
                  >
                    <Pencil className="h-3 w-3" />{ui(" Modifier le profil ")}</Button>
                )}

                {/* Badges (éditables) */}
                {heroBadges.length > 0 && (
                  <div className="flex flex-wrap items-center justify-start gap-2">
                    {heroBadges.map((badge) => {
                      const text = l(badge.text);
                      if (!text) return null;
                      return (
                        <span
                          key={badge.id}
                          className={
                            sidebarMode
                              ? "work-hero-badge inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-[10px] font-medium"
                              : "inline-flex max-w-full items-center rounded-full border border-white/15 px-3 py-1 text-xs font-medium shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] backdrop-blur-md"
                          }
                          style={sidebarMode ? undefined : {
                            backgroundColor: badge.bgColor,
                            color: badge.textColor,
                          }}
                        >
                          <RichHtml
                            as="span"
                            html={text}
                            className="inline"
                          />
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Nom */}
                <RichHtml
                  as="h1"
                  html={profile.name}
                  className={
                    sidebarMode
                      ? "work-hero-name text-[1.12rem] font-semibold tracking-[-0.02em] text-zinc-50"
                      : "text-2xl font-semibold tracking-[-0.02em] text-zinc-50 sm:text-3xl"
                  }
                />

                {/* Titre */}
                <RichHtml
                  html={l(profile.title)}
                  className={
                    sidebarMode
                      ? "work-hero-title text-[0.78rem] font-medium leading-snug text-zinc-200/85"
                      : "text-sm font-normal tracking-[0.01em] text-zinc-200/90 sm:text-base"
                  }
                />

                <div aria-hidden className={sidebarMode ? "work-hero-rule" : "h-px w-12 bg-gradient-to-r from-white/30 to-transparent"} />

                {/* Bio */}
                {l(profile.bio) && (
                  <div className="w-full max-w-2xl">
                    <div className="max-w-2xl">
                      <RichHtml
                        html={l(profile.bio)}
                        className={
                          sidebarMode
                            ? "work-hero-bio text-[0.75rem] leading-relaxed text-zinc-300/80"
                            : "text-sm leading-6 text-zinc-300/90 sm:text-[0.95rem]"
                        }
                      />
                    </div>
                  </div>
                )}

                <WorkShare embedded />

                {/* Email */}
                {c.showHeroEmail && (
                  <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-sm text-zinc-200 lg:justify-start">
                    {c.showHeroEmail && (
                      <a
                        href={`mailto:${profile.email}`}
                        className="inline-flex items-center gap-1.5 transition hover:text-teal-300"
                      >
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <RichHtml
                          as="span"
                          html={emailLabelText || profile.email}
                          className="inline"
                        />
                      </a>
                    )}
                  </div>
                )}

                {/* Boutons sur une ligne */}
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-0.5 lg:justify-start">
                  {c.showHeroShowreel && profile.showreelUrl && (
                    <MagneticButton>
                      <Button size="default" onClick={scrollToShowreel}>
                        <Play className="h-4 w-4" />
                        <RichHtml
                          as="span"
                          html={l(c.heroShowreelLabel)}
                          className="inline"
                        />
                      </Button>
                    </MagneticButton>
                  )}
                  {c.showHeroCv && (
                    <MagneticButton>
                      <Button
                        size="default"
                        variant="secondary"
                        onClick={handleDownloadCv}
                      >
                        <FileDown className="h-4 w-4" />
                        <RichHtml
                          as="span"
                          html={l(c.heroCvLabel)}
                          className="inline"
                        />
                      </Button>
                    </MagneticButton>
                  )}
                  <ExtraDocumentButtons placement="hero" size="default" />
                </div>
              </motion.div>
            </div>
          </GlassCard>
        </div>

        {showShowreel && <ShowreelEmbed />}
      </div>
      )}

      {/* —— Edit dialog —— */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent
          size="form"
          className="flex max-h-[min(92dvh,900px)] flex-col gap-0 overflow-hidden p-0"
        >
          <div className="shrink-0 border-b border-white/10 px-6 pb-3 pt-6 pr-12">
            <DialogHeader>
              <DialogTitle>{ui("Modifier le profil (Hero)")}</DialogTitle>
              <p className="text-xs text-zinc-500">{ui("Nom, métier et présentation. Rien de plus.")}</p>
            </DialogHeader>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-4">
            <div className="grid gap-4">
              <RichTextField
                label={ui("Nom")}
                value={draft.name}
                onChange={(name) => setDraft((prev) => ({ ...prev, name }))}
                compact
                placeholder={ui("Patrick Roziel")}
                id="name"
              />
              <RichLocalizedField
                label={ui("Ce que je fais")}
                value={draft.title}
                onChange={(title) => setDraft((prev) => ({ ...prev, title }))}
                compact
                rows={2}
                id="title"
              />
              <RichLocalizedField
                label={ui("Présentation")}
                value={draft.bio}
                onChange={(bio) => setDraft((prev) => ({ ...prev, bio }))}
                rows={5}
                id="bio"
              />
              <p className="text-[11px] leading-relaxed text-zinc-500">{ui("Le fond se change avec le bouton « Fond » dans la barre du haut. Les autres réglages avancés sont conservés mais volontairement masqués.")}</p>
            </div>
          </div>

          <div className="shrink-0 border-t border-white/10 bg-black/20 px-6 py-3">
            <DialogFooter className="sm:justify-end">
              <Button variant="secondary" onClick={() => setEditOpen(false)}>{ui(" Annuler ")}</Button>
              <Button onClick={saveProfile}>{ui("Enregistrer")}</Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={photoOpen} onOpenChange={setPhotoOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{ui("Photo de profil")}</DialogTitle>
          </DialogHeader>
          <ImageUpload
            value={profile.photo}
            onChange={(photo) => updateProfile({ photo })}
            aspectClassName="aspect-square max-w-[240px] mx-auto w-full"
            round
            label={ui("Glissez ou cliquez pour uploader")}
            folder="patrick-roziel/profile"
          />
          <DialogFooter>
            <Button onClick={() => setPhotoOpen(false)}>{ui("Fermer")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
