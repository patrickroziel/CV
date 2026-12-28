"use client";
import { PinQuotaError, replacePin, validatePinChanges } from "@/lib/pinning";
import { pinOnlyChanges } from "@/lib/pin-save";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  BackgroundImage,
  ComingSoonConfig,
  ContactConfig,
  Education,
  Experience,
  FeatureVideo,
  GhostPage,
  HeroGlassConfig,
  Language,
  LightNote,
  Locale,
  MainShowreel,
  NavConfig,
  PortfolioData,
  Profile,
  Project,
  QuotesConfig,
  SectionLabelsConfig,
  Skill,
  SocialConfig,
  SocialPost,
  UiPrefs,
} from "@/lib/types";
import { DATA_VERSION, DEFAULT_COMING_SOON, DEFAULT_NAV } from "@/lib/types";
import { DEFAULT_BACKGROUND, DEFAULT_PORTFOLIO } from "@/lib/defaults";
import {
  loadPortfolio,
  normalizeBackgroundImages,
  normalizeComingSoon,
  normalizeNav,
  savePortfolio,
} from "@/lib/storage";
import { createId } from "@/lib/utils";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { normalizeGhostPages } from "@/lib/ghost-pages";
import { normalizeLightNotes } from "@/lib/lights";
import { isEditEnvironment } from "@/lib/edit-env";

import { t as translate } from "@/i18n";
import {
  getL,
  liftToLocalized,
  setL,
  type MaybeLocalized,
} from "@/lib/i18n-content";


type PortfolioContextValue = {
  data: PortfolioData;
  isHydrated: boolean;
  /** True only on local (or NEXT_PUBLIC_ALLOW_EDIT) — never in production deploys */
  editAllowed: boolean;
  cloudStatus: "local" | "saved" | "saving" | "error";
  /** Active only when editAllowed */
  editMode: boolean;
  setEditMode: (v: boolean) => void;
  /** Public display locale */
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** Locale used when filling forms in edit mode */
  editingLocale: Locale;
  setEditingLocale: (locale: Locale) => void;
  /** Translate UI chrome key, e.g. `nav.home` */
  t: (key: string) => string;
  /** Resolve localized content for display (or editingLocale when editMode) */
  l: (value: MaybeLocalized) => string;
  /** Always resolve with editingLocale (forms) */
  le: (value: MaybeLocalized) => string;
  toast: string | null;
  showToast: (msg: string) => void;
  updateProfile: (partial: Partial<Profile>) => void;
  /** @deprecated prefer updateBackgroundImages — keeps single-URL compat */
  updateBackground: (url: string) => void;
  /** Replace the wallpaper pool (order preserved). Syncs backgroundUrl. */
  updateBackgroundImages: (images: BackgroundImage[]) => void;
  /**
   * Atomic appearance save (images + UI prefs) — avoids race when
   * updateBackground + updateUi were called back-to-back.
   */
  updateAppearance: (
    images: BackgroundImage[],
    ui?: Partial<UiPrefs>,
    heroGlass?: HeroGlassConfig
  ) => void;
  updateUi: (partial: Partial<UiPrefs>) => void;
  updateContact: (partial: Partial<ContactConfig>) => void;
  updateQuotes: (partial: Partial<QuotesConfig> | QuotesConfig) => void;
  updateSectionLabels: (partial: Partial<SectionLabelsConfig>) => void;
  updateNav: (partial: Partial<NavConfig> | NavConfig) => void;
  updateComingSoon: (partial: Partial<ComingSoonConfig>) => void;
  updateFeatureVideos: (videos: FeatureVideo[]) => void;
  updateMainShowreel: (showreel: MainShowreel) => void;
  addExperience: (exp: Omit<Experience, "id">) => void;
  updateExperience: (id: string, partial: Partial<Experience>) => void;
  removeExperience: (id: string) => void;
  addProject: (project: Omit<Project, "id">) => void;
  updateProject: (id: string, partial: Partial<Project>) => void;
  removeProject: (id: string) => void;
  addSkill: (skill: Omit<Skill, "id">) => void;
  updateSkill: (id: string, partial: Partial<Skill>) => void;
  removeSkill: (id: string) => void;
  addEducation: (edu: Omit<Education, "id">) => void;
  updateEducation: (id: string, partial: Partial<Education>) => void;
  removeEducation: (id: string) => void;
  addLanguage: (lang: Omit<Language, "id">) => void;
  updateLanguage: (id: string, partial: Partial<Language>) => void;
  removeLanguage: (id: string) => void;
  updateSocial: (partial: Partial<SocialConfig>) => void;
  addSocialPost: (post: Omit<SocialPost, "id">, replacePinnedId?: string) => void;
  updateSocialPost: (id: string, partial: Partial<SocialPost>, replacePinnedId?: string) => void;
  renameAirSeries: (from: string, to: string) => void;
  removeSocialPost: (id: string) => void;
  reorderSocialPosts: (orderedIds: string[]) => void;
  addGhostPage: (page: GhostPage) => void;
  updateGhostPage: (id: string, partial: Partial<GhostPage>, toastMsg?: string) => void;
  removeGhostPage: (id: string) => void;
  addLightNote: (note: LightNote) => void;
  updateLightNote: (id: string, partial: Partial<LightNote>) => void;
  removeLightNote: (id: string) => void;
  resetToDefaults: () => void;
};

const PortfolioContext = createContext<PortfolioContextValue | null>(null);

export function PortfolioProvider({ children, initialData, initialLocale = "fr" }: { children: React.ReactNode; initialData?: PortfolioData; initialLocale?: Locale }) {
  const [data, setData] = useState<PortfolioData>(initialData || DEFAULT_PORTFOLIO);
  const [isHydrated, setIsHydrated] = useState(Boolean(initialData));
  const [editAllowed, setEditAllowed] = useState(false);
  const [cloudMode, setCloudMode] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<"local" | "saved" | "saving" | "error">("local");
  const cloudSync = useRef<{ revision: number; writeSeq: number; saved: string; blocked: boolean; queue: Promise<void> }>({
    revision: 0, writeSeq: 0, saved: "", blocked: false, queue: Promise.resolve(),
  });
  const [editModeRaw, setEditModeRaw] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [editingLocale,setEditingLocale] = useState<Locale>("fr");

  // editMode is always false for public/production visitors
  const editMode = editAllowed && editModeRaw;

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const local = isEditEnvironment();
      let authenticated = false;
      const mayBeAdmin = document.cookie.split(/;\s*/).includes("pr_bo=1");
      if (mayBeAdmin) {
        try {
          const response = await fetch("/api/backoffice/session", { cache: "no-store" });
          if (response.ok) {
            const result = (await response.json()) as { authenticated?: boolean };
            authenticated = result.authenticated === true;
          }
        } catch { /* Offline local editing keeps working. */ }
      }

      if (authenticated) {
        try {
          const response = await fetch("/api/backoffice/content", { cache: "no-store" });
          if (!response.ok) throw new Error("Cloud indisponible");
          const result = (await response.json()) as { data: PortfolioData; revision: number; writeSeq?: number };
          if (cancelled) return;
          const normalized = {
            ...result.data,
            version: DATA_VERSION,
            ghostPages: normalizeGhostPages(result.data.ghostPages),
            lightNotes: normalizeLightNotes(result.data.lightNotes),
          };
          cloudSync.current.revision = result.revision;
          cloudSync.current.writeSeq = typeof result.writeSeq === "number" ? result.writeSeq : 0;
          cloudSync.current.saved = JSON.stringify(normalized);
          cloudSync.current.blocked = false;
          setData(normalized);
          // Don't permit cloud edits until the first explicit JSON import.
          // Otherwise a newly opened admin page could persist an incomplete snapshot.
          setCloudMode(result.revision > 0);
          setCloudStatus(result.revision > 0 ? "saved" : "local");
          setEditAllowed(result.revision > 0);
          setIsHydrated(true);
          return;
        } catch { if (!cancelled) setCloudStatus("error"); }
      }

      let initial = local ? loadPortfolio() : initialData || structuredClone(DEFAULT_PORTFOLIO);
      // The anonymous endpoint strips drafts; failures fall back to the deployed snapshot.
      if (!local && !initialData) {
        try {
          const response = await fetch("/api/portfolio");
          if (response.ok) {
            const result = (await response.json()) as { data?: PortfolioData };
            if (result.data) initial = result.data;
          }
        } catch { /* Snapshot remains available. */ }
      }
      if (cancelled) return;
      setData({ ...initial, ghostPages: normalizeGhostPages(initial.ghostPages), lightNotes: normalizeLightNotes(initial.lightNotes) });
      setEditAllowed(local);
      setEditModeRaw(false);
      setIsHydrated(true);
    }
    void hydrate();
    return () => { cancelled = true; };
  }, []);

  // Safety net: persist the latest provider state again after React settles.
  // Individual mutations already save synchronously; this debounced write
  // prevents a later render/remount from reviving an older value.
  useEffect(() => {
    if (!isHydrated || !editAllowed || cloudMode) return;
    const timer = window.setTimeout(() => {
      try {
        savePortfolio(data);
      } catch {
        /* the normal mutation path already surfaces storage errors */
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [data, isHydrated, editAllowed, cloudMode]);

  const cloudModeRef = useRef(false);
  const dataRef = useRef(data);
  cloudModeRef.current = cloudMode;
  dataRef.current = data;

  const enqueueCloudSave = useCallback((serialized: string) => {
    cloudSync.current.queue = cloudSync.current.queue.then(async () => {
      if (!cloudModeRef.current || cloudSync.current.blocked) return;
      if (serialized !== JSON.stringify(dataRef.current) || serialized === cloudSync.current.saved) return;
      const writeSeq = cloudSync.current.writeSeq + 1;
      cloudSync.current.writeSeq = writeSeq;
      setCloudStatus("saving");
      const changes = pinOnlyChanges(cloudSync.current.saved, serialized);
      const send = () => fetch("/api/backoffice/content", {
        method: changes ? "PATCH" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(changes ? { changes } : { data: JSON.parse(serialized) as PortfolioData }),
          expectedRevision: cloudSync.current.revision,
          writeSeq,
        }),
      });
      try {
        let response = await send();
        if (!response.ok && response.status !== 401 && serialized === JSON.stringify(dataRef.current)) {
          await new Promise((resolve) => window.setTimeout(resolve, 600));
          response = await send();
        }
        if (serialized !== JSON.stringify(dataRef.current)) return;
        if (!response.ok) {
          let detail = "";
          try {
            const payload = (await response.json()) as { error?: string };
            detail = payload.error?.trim() || "";
          } catch { /* ignore */ }
          if (response.status === 401) cloudSync.current.blocked = true;
          throw new Error(detail || (response.status === 401
            ? "Session expirée. Reconnecte-toi, puis réenregistre."
            : "Sauvegarde cloud impossible. Réessaie dans un instant."));
        }
        const result = (await response.json()) as { revision?: number; writeSeq?: number; stale?: boolean };
        if (result.stale) return;
        if (typeof result.revision === "number") cloudSync.current.revision = result.revision;
        if (typeof result.writeSeq === "number") cloudSync.current.writeSeq = Math.max(cloudSync.current.writeSeq, result.writeSeq);
        cloudSync.current.saved = serialized;
        setCloudStatus("saved");
        setToast("Enregistré");
        window.setTimeout(() => setToast(null), 1800);
        const latest = JSON.stringify(dataRef.current);
        if (latest !== serialized) enqueueCloudSave(latest);
      } catch (error) {
        if (serialized !== JSON.stringify(dataRef.current)) return;
        setCloudStatus("error");
        setToast(error instanceof Error ? error.message : "Erreur cloud");
        window.setTimeout(() => setToast(null), 6000);
      }
    });
  }, []);

  useEffect(() => {
    const flush = () => {
      if (!cloudModeRef.current || cloudSync.current.blocked) return;
      const serialized = JSON.stringify(dataRef.current);
      if (serialized === cloudSync.current.saved) return;
      const writeSeq = cloudSync.current.writeSeq + 1;
      cloudSync.current.writeSeq = writeSeq;
      const changes = pinOnlyChanges(cloudSync.current.saved, serialized);
      void fetch("/api/backoffice/content", {
        method: changes ? "PATCH" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(changes ? { changes } : { data: dataRef.current }),
          expectedRevision: cloudSync.current.revision,
          writeSeq,
        }),
      }).catch(() => undefined);
    };
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, []);

  useEffect(() => {
    if (!isHydrated || !cloudMode || cloudSync.current.blocked) return;
    // Debounce serialization too. Keep pagehide flush, revision and writeSeq checks.
    const timer = window.setTimeout(() => {
      const serialized = JSON.stringify(data);
      if (serialized !== cloudSync.current.saved) enqueueCloudSave(serialized);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [data, isHydrated, cloudMode, enqueueCloudSave]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next === "en" ? "en" : "fr");
    if (typeof document !== "undefined") {
      document.documentElement.lang = next === "en" ? "en" : "fr";
    }
  }, []);

  

  const setEditMode = useCallback((v: boolean) => {
    if (!editAllowed) {
      setEditModeRaw(false);
      return;
    }
    setEditModeRaw(v);
  }, [editAllowed]);

  const t = useCallback(
    (key: string) => translate(key, locale),
    [locale]
  );

  /** Public pages use the active locale. Edit mode stays on the French source. */
  const l = useCallback(
    (value: MaybeLocalized) =>
      getL(value, editMode ? "fr" : locale),
    [editMode, locale]
  );

  const le = useCallback(
    (value: MaybeLocalized) => getL(value, "fr"),
    []
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  }, []);

  const persist = useCallback(
    (
      next: PortfolioData | ((prev: PortfolioData) => PortfolioData),
      toastMsg?: string
    ) => {
      setData((prev) => {
        const resolved = typeof next === "function" ? next(prev) : next;
        const withVersion = { ...resolved, version: DATA_VERSION };
        // Cloud edits are persisted by the revision-checked server queue.
        // Do not duplicate the entire private portfolio in limited localStorage.
        if (!cloudModeRef.current) {
          try {
            savePortfolio(withVersion);
            if (toastMsg) showToast(toastMsg);
          } catch {
            showToast("Quota de stockage dépassé — image trop lourde ?");
          }
        }
        return withVersion;
      });
    },
    [showToast]
  );

  const updateProfile = useCallback(
    (partial: Partial<Profile>) => {
      persist(
        (prev) => ({
          ...prev,
          profile: { ...prev.profile, ...partial },
        }),
        "Enregistré"
      );
    },
    [persist]
  );

  const updateBackground = useCallback(
    (url: string) => {
      const trimmed = url.trim();
      if (!trimmed) return;
      persist((prev) => {
        const images = normalizeBackgroundImages(
          prev.backgroundImages,
          prev.backgroundUrl
        );
        // Replace pool with this single URL if empty, else update fallback + ensure present
        const hasUrl = images.some((img) => img.url === trimmed);
        const nextImages = hasUrl
          ? images
          : [...images, { id: createId(), url: trimmed }];
        return {
          ...prev,
          backgroundUrl: trimmed,
          backgroundImages: nextImages,
        };
      }, "Fond mis à jour");
    },
    [persist]
  );

  const updateBackgroundImages = useCallback(
    (images: BackgroundImage[]) => {
      persist((prev) => {
        const list = normalizeBackgroundImages(
          images,
          prev.backgroundUrl || DEFAULT_BACKGROUND
        );
        return {
          ...prev,
          backgroundImages: list,
          backgroundUrl: list[0]?.url || DEFAULT_BACKGROUND,
        };
      }, "Fonds d’écran mis à jour");
    },
    [persist]
  );

  const updateAppearance = useCallback(
    (
      images: BackgroundImage[],
      ui?: Partial<UiPrefs>,
      heroGlass?: HeroGlassConfig
    ) => {
      persist((prev) => {
        const list = normalizeBackgroundImages(
          images,
          prev.backgroundUrl || DEFAULT_BACKGROUND
        );
        return {
          ...prev,
          backgroundImages: list,
          backgroundUrl: list[0]?.url || DEFAULT_BACKGROUND,
          ui: ui ? { ...prev.ui, ...ui } : prev.ui,
          heroGlass: heroGlass ?? prev.heroGlass,
        };
      }, "Apparence enregistrée");
    },
    [persist]
  );

  const updateUi = useCallback(
    (partial: Partial<UiPrefs>) => {
      persist((prev) => ({
        ...prev,
        ui: { ...prev.ui, ...partial },
      }));
    },
    [persist]
  );

  const updateContact = useCallback(
    (partial: Partial<ContactConfig>) => {
      // Always functional — sequential updates (e.g. profile + contact) must not clobber each other
      persist(
        (prev) => ({
          ...prev,
          contact: { ...prev.contact, ...partial },
        }),
        "Contact mis à jour"
      );
    },
    [persist]
  );

  const updateQuotes = useCallback(
    (partial: Partial<QuotesConfig> | QuotesConfig) => {
      persist((prev) => {
        const current = prev.quotes;
        const nextServices =
          "services" in partial && Array.isArray(partial.services)
            ? partial.services
            : current.services;
        return {
          ...prev,
          quotes: {
            ...current,
            ...partial,
            services: nextServices,
          },
        };
      }, "Devis mis à jour");
    },
    [persist]
  );

  const updateSectionLabels = useCallback(
    (partial: Partial<SectionLabelsConfig>) => {
      persist(
        (prev) => ({
          ...prev,
          sectionLabels: {
            ...(prev.sectionLabels ?? DEFAULT_PORTFOLIO.sectionLabels),
            ...partial,
          },
        }),
        "Titres de section mis à jour"
      );
    },
    [persist]
  );

  const updateNav = useCallback(
    (partial: Partial<NavConfig> | NavConfig) => {
      persist(
        (prev) => {
          const current = normalizeNav(prev.nav ?? DEFAULT_NAV);
          const merged = { ...current };
          for (const id of Object.keys(partial) as (keyof NavConfig)[]) {
            const p = partial[id];
            if (!p) continue;
            merged[id] = {
              label:
                p.label != null
                  ? (p.label as typeof current[typeof id]["label"])
                  : current[id].label,
              visible:
                typeof p.visible === "boolean"
                  ? p.visible
                  : current[id].visible,
            };
          }
          return { ...prev, nav: normalizeNav(merged) };
        },
        "Navigation mise à jour"
      );
    },
    [persist]
  );

  const updateComingSoon = useCallback(
    (partial: Partial<ComingSoonConfig>) => {
      persist(
        (prev) => ({
          ...prev,
          comingSoon: normalizeComingSoon({
            ...(prev.comingSoon ?? DEFAULT_COMING_SOON),
            ...partial,
          }),
        }),
        partial.enabled === true
          ? "Coming Soon activé (vue publique)"
          : partial.enabled === false
            ? "Coming Soon désactivé"
            : "Coming Soon mis à jour"
      );
    },
    [persist]
  );

  const updateFeatureVideos = useCallback(
    (videos: FeatureVideo[]) => {
      persist(
        (prev) => ({ ...prev, featureVideos: videos }),
        "Vidéos mises à jour"
      );
    },
    [persist]
  );

  const updateMainShowreel = useCallback(
    (showreel: MainShowreel) => {
      // Keep profile.showreelUrl in sync for contact/hero when YouTube
      persist((prev) => {
        const nextProfile =
          showreel.videoType === "youtube" && showreel.videoUrl
            ? { ...prev.profile, showreelUrl: showreel.videoUrl }
            : prev.profile;
        return {
          ...prev,
          mainShowreel: showreel,
          profile: nextProfile,
        };
      }, "Showreel mis à jour");
    },
    [persist]
  );

  const addExperience = useCallback(
    (exp: Omit<Experience, "id">) => {
      persist(
        (prev) => ({
          ...prev,
          experiences: [{ ...exp, id: createId() }, ...prev.experiences],
        }),
        "Expérience ajoutée"
      );
    },
    [persist]
  );

  const updateExperience = useCallback(
    (id: string, partial: Partial<Experience>) => {
      persist(
        (prev) => ({
          ...prev,
          experiences: prev.experiences.map((e) =>
            e.id === id ? { ...e, ...partial } : e
          ),
        }),
        "Enregistré"
      );
    },
    [persist]
  );

  const removeExperience = useCallback(
    (id: string) => {
      persist(
        (prev) => ({
          ...prev,
          experiences: prev.experiences.filter((e) => e.id !== id),
        }),
        "Supprimé"
      );
    },
    [persist]
  );

  const addProject = useCallback(
    (project: Omit<Project, "id">) => {
      persist(
        (prev) => ({
          ...prev,
          projects: [{ ...project, id: createId() }, ...prev.projects],
        }),
        "Projet ajouté"
      );
    },
    [persist]
  );

  const updateProject = useCallback(
    (id: string, partial: Partial<Project>) => {
      persist(
        (prev) => ({
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === id ? { ...p, ...partial } : p
          ),
        }),
        "Enregistré"
      );
    },
    [persist]
  );

  const removeProject = useCallback(
    (id: string) => {
      persist(
        (prev) => ({
          ...prev,
          projects: prev.projects.filter((p) => p.id !== id),
        }),
        "Supprimé"
      );
    },
    [persist]
  );

  const addSkill = useCallback(
    (skill: Omit<Skill, "id">) => {
      persist(
        (prev) => ({
          ...prev,
          skills: [...prev.skills, { ...skill, id: createId() }],
        }),
        "Compétence ajoutée"
      );
    },
    [persist]
  );

  const updateSkill = useCallback(
    (id: string, partial: Partial<Skill>) => {
      persist(
        (prev) => ({
          ...prev,
          skills: prev.skills.map((s) =>
            s.id === id ? { ...s, ...partial } : s
          ),
        }),
        "Enregistré"
      );
    },
    [persist]
  );

  const removeSkill = useCallback(
    (id: string) => {
      persist(
        (prev) => ({
          ...prev,
          skills: prev.skills.filter((s) => s.id !== id),
        }),
        "Supprimé"
      );
    },
    [persist]
  );

  const addEducation = useCallback(
    (edu: Omit<Education, "id">) => {
      persist(
        (prev) => ({
          ...prev,
          education: [{ ...edu, id: createId() }, ...prev.education],
        }),
        "Formation ajoutée"
      );
    },
    [persist]
  );

  const updateEducation = useCallback(
    (id: string, partial: Partial<Education>) => {
      persist(
        (prev) => ({
          ...prev,
          education: prev.education.map((e) =>
            e.id === id ? { ...e, ...partial } : e
          ),
        }),
        "Enregistré"
      );
    },
    [persist]
  );

  const removeEducation = useCallback(
    (id: string) => {
      persist(
        (prev) => ({
          ...prev,
          education: prev.education.filter((e) => e.id !== id),
        }),
        "Supprimé"
      );
    },
    [persist]
  );

  const addLanguage = useCallback(
    (lang: Omit<Language, "id">) => {
      persist(
        (prev) => ({
          ...prev,
          languages: [...prev.languages, { ...lang, id: createId() }],
        }),
        "Langue ajoutée"
      );
    },
    [persist]
  );

  const updateLanguage = useCallback(
    (id: string, partial: Partial<Language>) => {
      persist(
        (prev) => ({
          ...prev,
          languages: prev.languages.map((l) =>
            l.id === id ? { ...l, ...partial } : l
          ),
        }),
        "Enregistré"
      );
    },
    [persist]
  );

  const removeLanguage = useCallback(
    (id: string) => {
      persist(
        (prev) => ({
          ...prev,
          languages: prev.languages.filter((l) => l.id !== id),
        }),
        "Supprimé"
      );
    },
    [persist]
  );

  const updateSocial = useCallback(
    (partial: Partial<SocialConfig>) => {
      persist(
        (prev) => ({
          ...prev,
          social: {
            ...(prev.social ?? DEFAULT_PORTFOLIO.social),
            ...partial,
          },
        }),
        "Médias mis à jour"
      );
    },
    [persist]
  );

function noticeMarkup(value: SocialPost["noticeIntro"]) {
  return getL(value, "fr").replace(/\s+/g, " ").trim();
}

function withSharedAirNotices(
  posts: SocialPost[],
  intro: SocialPost["noticeIntro"] | undefined,
  reply: SocialPost["noticeReply"] | undefined,
  introChanged: boolean,
  replyChanged: boolean,
) {
  if (!introChanged && !replyChanged) return posts;
  return posts.map((post) => {
    if ((post.universe ?? "notes") !== "air") return post;
    return {
      ...post,
      ...(introChanged ? { noticeIntro: intro } : {}),
      ...(replyChanged ? { noticeReply: reply } : {}),
    };
  });
}

function isLivrePost(post: SocialPost) {
  return (post.universe ?? "notes") !== "air" && coercePostCategory(post) === "Livre";
}

function withSharedBookNotice(
  posts: SocialPost[],
  notice: SocialPost["noticeIntro"] | undefined,
  changed: boolean,
) {
  if (!changed || notice === undefined) return posts;
  return posts.map((post) => (isLivrePost(post) ? { ...post, noticeIntro: notice } : post));
}

  const addSocialPost = useCallback(
    (post: Omit<SocialPost, "id">, replacePinnedId?: string) => {
      persist((prev) => {
        const current = prev.socialPosts ?? [];
        const minOrder = current.reduce(
          (min, p) => Math.min(min, p.order),
          0
        );
        const created: SocialPost = { ...post, id: createId(), order: minOrder - 1 };
        try { replacePin(current, created, replacePinnedId); }
        catch (error) { if (error instanceof PinQuotaError) { showToast(error.message); return prev; } throw error; }
        const replaced = current.map(item => item.id === replacePinnedId ? { ...item, pinned: false, pinnedAt: null } : item);
        const isAir = (created.universe ?? "notes") === "air";
        const isBook = isLivrePost(created);
        const sample = current.find((item) => (item.universe ?? "notes") === "air");
        const bookSample = current.find((item) => isLivrePost(item));
        const posts = withSharedBookNotice(
          withSharedAirNotices(
            [created, ...replaced],
            created.noticeIntro,
            created.noticeReply,
            isAir && noticeMarkup(created.noticeIntro) !== noticeMarkup(sample?.noticeIntro),
            isAir && noticeMarkup(created.noticeReply) !== noticeMarkup(sample?.noticeReply),
          ),
          created.noticeIntro,
          isBook && noticeMarkup(created.noticeIntro) !== noticeMarkup(bookSample?.noticeIntro),
        );
        return { ...prev, socialPosts: posts };
      }, "Post ajouté");
    },
    [persist, showToast]
  );

  const updateSocialPost = useCallback(
    (id: string, partial: Partial<SocialPost>, replacePinnedId?: string) => {
      persist((prev) => {
        const posts = prev.socialPosts ?? [];
        const current = posts.find((post) => post.id === id);
        let nextPartial = partial;
        if (nextPartial.pinned === true && current?.pinned !== true) {
          if (!nextPartial.pinnedAt) nextPartial = { ...nextPartial, pinnedAt: new Date().toISOString() };
        }
        if (nextPartial.pinned === false) nextPartial = { ...nextPartial, pinnedAt: null };
        const mergedPin = { ...current, ...nextPartial } as SocialPost;
        let replaced: SocialPost[];
        try {
          replaced = replacePin(posts, mergedPin, replacePinnedId);
          validatePinChanges(posts, replaced.map(item => item.id === id ? mergedPin : item));
        } catch (error) { if (error instanceof PinQuotaError) { showToast(error.message); return prev; } throw error; }
        const isAir = mergedPin.universe === "air";
        const introChanged = isAir && nextPartial.noticeIntro !== undefined && noticeMarkup(nextPartial.noticeIntro) !== noticeMarkup(current?.noticeIntro);
        const replyChanged = isAir && nextPartial.noticeReply !== undefined && noticeMarkup(nextPartial.noticeReply) !== noticeMarkup(current?.noticeReply);
        const merged = { ...current, ...nextPartial, universe: nextPartial.universe ?? current?.universe } as SocialPost;
        const bookChanged = isLivrePost(merged) && nextPartial.noticeIntro !== undefined && noticeMarkup(nextPartial.noticeIntro) !== noticeMarkup(current?.noticeIntro);
        return {
          ...prev,
          socialPosts: withSharedBookNotice(
            withSharedAirNotices(
              replaced.map((post) => (post.id === id ? { ...post, ...nextPartial } : post)),
              nextPartial.noticeIntro,
              nextPartial.noticeReply,
              introChanged,
              replyChanged,
            ),
            nextPartial.noticeIntro,
            bookChanged,
          ),
        };
      }, "Enregistré");
    },
    [persist, showToast]
  );

  const renameAirSeries = useCallback((from: string, to: string) => {
    const previous = from.trim().replace(/\s+/g, " ");
    const nextName = to.trim().replace(/\s+/g, " ").slice(0, 160);
    if (!previous || !nextName || previous === nextName) return;
    const key = previous.toLocaleLowerCase("fr");
    persist((prev) => ({
      ...prev,
      socialPosts: (prev.socialPosts ?? []).map((post) => {
        if ((post.universe ?? "notes") !== "air") return post;
        const name = getL(post.subtitle, "fr").trim().replace(/\s+/g, " ");
        if (name.toLocaleLowerCase("fr") !== key) return post;
        return { ...post, subtitle: setL(liftToLocalized(post.subtitle), "fr", nextName) };
      }),
    }), "Série renommée");
  }, [persist]);


  const removeSocialPost = useCallback(
    (id: string) => {
      persist(
        (prev) => ({
          ...prev,
          socialPosts: (prev.socialPosts ?? []).filter((p) => p.id !== id),
        }),
        "Post supprimé"
      );
    },
    [persist]
  );

  const addGhostPage = useCallback(
    (page: GhostPage) => {
      persist((prev) => ({
        ...prev,
        ghostPages: [page, ...(prev.ghostPages ?? []).filter((item) => item.id !== page.id && item.slug !== page.slug)],
      }), "Page fantôme créée");
    },
    [persist]
  );

  const updateGhostPage = useCallback(
    (id: string, partial: Partial<GhostPage>, toastMsg?: string) => {
      persist((prev) => ({
        ...prev,
        ghostPages: (prev.ghostPages ?? []).map((page) =>
          page.id === id ? { ...page, ...partial, updatedAt: new Date().toISOString() } : page
        ),
      }), toastMsg);
    },
    [persist]
  );

  const removeGhostPage = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        ghostPages: (prev.ghostPages ?? []).filter((page) => page.id !== id),
      }), "Page fantôme supprimée");
    },
    [persist]
  );

  const reorderSocialPosts = useCallback(
    (orderedIds: string[]) => {
      persist((prev) => {
        const byId = new Map((prev.socialPosts ?? []).map((p) => [p.id, p]));
        const next: SocialPost[] = [];
        orderedIds.forEach((id, i) => {
          const post = byId.get(id);
          if (post) {
            next.push({ ...post, order: i });
            byId.delete(id);
          }
        });
        // Keep any leftover posts at the end
        for (const leftover of byId.values()) {
          next.push({ ...leftover, order: next.length });
        }
        return { ...prev, socialPosts: next };
      });
    },
    [persist]
  );

  const removeLightNote = useCallback((id: string) => {
    persist((prev) => ({
      ...prev,
      lightNotes: (prev.lightNotes ?? []).filter((note) => note.id !== id),
    }), "Retiré de Lights");
  }, [persist]);

  const updateLightNote = useCallback((id: string, partial: Partial<LightNote>) => {
    persist((prev) => ({
      ...prev,
      lightNotes: (prev.lightNotes ?? []).map((note) => note.id === id ? { ...note, ...partial, id } : note),
    }), "Format enregistré");
  }, [persist]);

  const addLightNote = useCallback((note: LightNote) => {
    persist((prev) => ({
      ...prev,
      lightNotes: [note, ...(prev.lightNotes ?? []).filter((item) => item.id !== note.id)],
    }), "Publié dans Lights");
  }, [persist]);

  const resetToDefaults = useCallback(() => {
    persist(structuredClone(DEFAULT_PORTFOLIO), "Données réinitialisées");
  }, [persist]);

  const value = useMemo(
    () => ({
      data: !editMode && initialData ? initialData : data,
      isHydrated,
      editAllowed,
      cloudStatus,
      editMode,
      setEditMode,
      locale,
      setLocale,
      editingLocale,
      setEditingLocale,
      t,
      l,
      le,
      toast,
      showToast,
      updateProfile,
      updateBackground,
      updateBackgroundImages,
      updateAppearance,
      updateUi,
      updateContact,
      updateQuotes,
      updateSectionLabels,
      updateNav,
      updateComingSoon,
      updateFeatureVideos,
      updateMainShowreel,
      addExperience,
      updateExperience,
      removeExperience,
      addProject,
      updateProject,
      removeProject,
      addSkill,
      updateSkill,
      removeSkill,
      addEducation,
      updateEducation,
      removeEducation,
      addLanguage,
      updateLanguage,
      removeLanguage,
      updateSocial,
      addSocialPost,
      updateSocialPost,
      renameAirSeries,
      removeSocialPost,
      reorderSocialPosts,
      addGhostPage,
      updateGhostPage,
      removeGhostPage,
      addLightNote,
      updateLightNote,
      removeLightNote,
      resetToDefaults,
    }),
    [
      data,
      initialData,
      isHydrated,
      editAllowed,
      cloudStatus,
      editMode,
      setEditMode,
      locale,
      setLocale,
      editingLocale,
      t,
      l,
      le,
      toast,
      showToast,
      updateProfile,
      updateBackground,
      updateBackgroundImages,
      updateAppearance,
      updateUi,
      updateContact,
      updateQuotes,
      updateSectionLabels,
      updateNav,
      updateComingSoon,
      updateFeatureVideos,
      updateMainShowreel,
      addExperience,
      updateExperience,
      removeExperience,
      addProject,
      updateProject,
      removeProject,
      addSkill,
      updateSkill,
      removeSkill,
      addEducation,
      updateEducation,
      removeEducation,
      addLanguage,
      updateLanguage,
      removeLanguage,
      updateSocial,
      addSocialPost,
      updateSocialPost,
      renameAirSeries,
      removeSocialPost,
      reorderSocialPosts,
      addGhostPage,
      updateGhostPage,
      removeGhostPage,
      addLightNote,
      updateLightNote,
      removeLightNote,
      resetToDefaults,
    ]
  );

  return (
    <PortfolioContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-6 left-1/2 z-[100] -translate-x-1/2 rounded-full border border-white/15 bg-black/60 px-4 py-2 text-sm text-zinc-100 shadow-xl backdrop-blur-xl"
        >
          {toast}
        </div>
      )}
    </PortfolioContext.Provider>
  );
}

export function useOptionalPortfolio() {
  return useContext(PortfolioContext);
}

export function usePortfolio() {
  const ctx = useContext(PortfolioContext);
  if (!ctx) {
    throw new Error("usePortfolio must be used within PortfolioProvider");
  }
  return ctx;
}
