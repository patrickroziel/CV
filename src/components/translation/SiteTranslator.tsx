"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePublicPathname as usePathname } from "@/components/i18n/EditionLink";
import { Check, Languages, LoaderCircle } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AUTOMATIC_LANGUAGE,
  DEFAULT_SITE_LANGUAGE,
  SITE_LANGUAGE_STORAGE_KEY,
  documentLanguage,
  getSiteLanguage,
  languageChoices,
  parseStoredPreference,
  preferenceMatchesQuery,
  resolveDisplayLanguage,
  serializePreference,
  isProtectedBrandLabel,
  type LanguagePreference,
} from "@/lib/site-translation";
import { hasTranslatableProse } from "@/lib/translation-shield";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { languageUrl } from "@/lib/editions/urls";
import { useEditionLanguage, useArticleRoutes } from "@/components/i18n/EditionLink";
import { cn } from "@/lib/utils";

function readBrowserLanguages() {
  const list = Array.isArray(navigator.languages) ? [...navigator.languages] : [];
  if (navigator.language) list.push(navigator.language);
  return list;
}

function readPreference(): LanguagePreference | null {
  try {
    return parseStoredPreference(localStorage.getItem(SITE_LANGUAGE_STORAGE_KEY));
  } catch {
    return null;
  }
}

function writePreference(preference: LanguagePreference) {
  try {
    localStorage.setItem(SITE_LANGUAGE_STORAGE_KEY, serializePreference(preference));
  } catch {
    // Private mode keeps the choice in memory for this visit.
  }
}

function isAutomatedVisitor() {
  const ua = navigator.userAgent || "";
  return /googlebot|bingbot|duckduckbot|baiduspider|yandex|facebookexternalhit|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|applebot|petalbot|ahrefs|semrush|dotbot|crawler|spider|headlesschrome|gptbot|claudebot|bytespider|google-inspectiontool/i.test(ua);
}

function publishLanguage(code: string) {
  document.documentElement.lang = window.location.pathname.startsWith("/pl/notes/") ? "pl" : documentLanguage(code);
  document.documentElement.dataset.translationLanguage = code;
}

const TRANSLATABLE_ATTRIBUTES = ["placeholder", "title", "aria-label", "alt"] as const;
const CACHE_KEY = "patrick-google-translation-cache-v1";
const ENGLISH_TARGETS = new Set(["en", "en-GB", "en-US"]);
let englishPackPromise: Promise<Record<string, string>> | null = null;
let paidTranslationBlocked = false;
let rateCooldownUntil = 0;

function loadEnglishPack() {
  englishPackPromise ??= import("@/i18n/english-pack.json").then((mod) => mod.default as Record<string, string>);
  return englishPackPromise;
}

async function withEnglishPack(cache: Record<string, Record<string, string>>, target: string) {
  if (!ENGLISH_TARGETS.has(target)) return cache[target] ?? {};
  const pack = await loadEnglishPack();
  return { ...(cache[target] ?? {}), ...pack };
}
const MAX_BATCH_ITEMS = 80;
const MAX_BATCH_CHARS = 4_800;
const MAX_CONCURRENT_BATCHES = 4;
const EXCLUDED_SELECTOR = [
  "script",
  "style",
  "noscript",
  "code",
  "pre",
  "textarea",
  "[data-no-translate]",
  "[translate='no']",
  ".rich-link-card-host",
].join(",");

const originalText = new WeakMap<Text, string>();
const originalAttributes = new WeakMap<Element, Map<string, string>>();

type PreferenceMode = "auto" | "manual" | "url";
type TranslationTarget =
  | { kind: "text"; node: Text; original: string }
  | { kind: "attribute"; element: Element; attribute: string; original: string };

class TranslationPaused extends Error {
  constructor() {
    super("paused");
    this.name = "TranslationPaused";
  }
}

class BurstLimited extends Error {
  constructor() {
    super("Trop de textes d’un coup. Une partie reste en français pour le moment.");
    this.name = "BurstLimited";
  }
}

function waitForRetry(seconds: number, signal: AbortSignal) {
  const ms = Math.min(8_000, Math.max(0, seconds) * 1000);
  if (signal.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  if (ms === 0) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function hasLetters(value: string) {
  return /\p{L}/u.test(value);
}

function isDomainLabel(value: string) {
  const text = value.trim();
  return /^https?:\/\/\S+$/i.test(text) || /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(text);
}

function shouldSkipElement(element: Element | null) {
  if (!element) return true;
  if (element.closest(EXCLUDED_SELECTOR)) return true;
  const editable = element.closest("[contenteditable]");
  if (editable && editable.getAttribute("contenteditable") !== "false") return true;
  if (element.closest("input, textarea, select, option")) return true;
  return false;
}

function addElementAttributes(element: Element, targets: TranslationTarget[]) {
  if (shouldSkipElement(element)) return;
  for (const attribute of TRANSLATABLE_ATTRIBUTES) {
    const value = element.getAttribute(attribute);
    if (!value?.trim() || !hasLetters(value) || isProtectedBrandLabel(value) || isDomainLabel(value)) continue;
    let stored = originalAttributes.get(element);
    if (!stored) {
      stored = new Map<string, string>();
      originalAttributes.set(element, stored);
    }
    const original = stored.get(attribute) ?? value;
    if (!stored.has(attribute)) stored.set(attribute, original);
    targets.push({ kind: "attribute", element, attribute, original });
  }
}

function collectTargets(root: ParentNode = document.body): TranslationTarget[] {
  const targets: TranslationTarget[] = [];

  if (root instanceof Element) addElementAttributes(root, targets);

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let current: Node | null;

  while ((current = walker.nextNode())) {
    const node = current as Text;
    const parent = node.parentElement;
    if (!parent || shouldSkipElement(parent)) continue;

    const value = node.nodeValue ?? "";
    if (!value.trim() || !hasLetters(value) || isProtectedBrandLabel(value) || isDomainLabel(value)) continue;

    const stored = originalText.get(node);
    const original = stored ?? value;
    if (stored == null) originalText.set(node, original);
    targets.push({ kind: "text", node, original });
  }

  root.querySelectorAll?.("*").forEach((element) => addElementAttributes(element, targets));
  return targets;
}

function collectTargetsFromRoots(roots: ParentNode[]) {
  const targets: TranslationTarget[] = [];
  const seenText = new WeakSet<Text>();
  const seenAttributes = new WeakMap<Element, Set<string>>();

  for (const root of roots) {
    for (const target of collectTargets(root)) {
      if (target.kind === "text") {
        if (seenText.has(target.node)) continue;
        seenText.add(target.node);
      } else {
        let attrs = seenAttributes.get(target.element);
        if (!attrs) {
          attrs = new Set<string>();
          seenAttributes.set(target.element, attrs);
        }
        if (attrs.has(target.attribute)) continue;
        attrs.add(target.attribute);
      }
      targets.push(target);
    }
  }

  return targets;
}

function restoreDocument() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const node = current as Text;
    const original = originalText.get(node);
    if (original != null && node.nodeValue !== original) node.nodeValue = original;
  }
  document.querySelectorAll("*").forEach((element) => {
    const stored = originalAttributes.get(element);
    if (!stored) return;
    for (const [attribute, original] of stored) {
      if (element.getAttribute(attribute) !== original) element.setAttribute(attribute, original);
    }
  });
}

function loadCache(): Record<string, Record<string, string>> {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Record<string, string>>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveCache(cache: Record<string, Record<string, string>>) {
  try {
    const compact: Record<string, Record<string, string>> = {};
    for (const [language, entries] of Object.entries(cache)) {
      compact[language] = Object.fromEntries(Object.entries(entries).slice(-1200));
    }
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(compact));
  } catch {
    // Cache is optional. Translation still works without it.
  }
}

function decodeEntities(value: string) {
  const textarea = document.createElement("textarea");
  textarea.innerHTML = value;
  return textarea.value;
}

async function requestTranslations(texts: string[], target: string, signal: AbortSignal) {
  if (paidTranslationBlocked) throw new TranslationPaused();
  if (Date.now() < rateCooldownUntil) throw new BurstLimited();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texts, target }),
      signal,
    });
    const payload = (await response.json().catch(() => ({}))) as {
      translations?: unknown;
      error?: string;
      budget?: string;
      dialect?: string;
      complete?: boolean;
    };
    if (response.status === 429 && payload.budget === "rate") {
      const header = Number(response.headers.get("Retry-After"));
      const retryAfter = Number.isFinite(header) && header > 0 ? header : 2;
      if (retryAfter <= 15 && attempt < 2) {
        await waitForRetry(retryAfter, signal);
        continue;
      }
      rateCooldownUntil = Date.now() + Math.min(15, retryAfter) * 1000;
      throw new BurstLimited();
    }
    if (response.status === 429 || response.status === 503) {
      paidTranslationBlocked = true;
      if (response.status === 429 && Array.isArray(payload.translations)) {
        return {
          translations: payload.translations.map((item) => (typeof item === "string" ? decodeEntities(item) : "")),
          incompleteDialect: false,
        };
      }
      throw new TranslationPaused();
    }
    if (!response.ok || !Array.isArray(payload.translations)) {
      throw new Error(payload.error || "Traduction indisponible");
    }
    return {
      translations: payload.translations.map((item) => (typeof item === "string" ? decodeEntities(item) : "")),
      incompleteDialect: payload.dialect === "cache-only" && payload.complete === false,
    };
  }
  throw new BurstLimited();
}

function applyValue(target: TranslationTarget, value: string) {
  if (target.kind === "text") {
    if (target.node.isConnected) target.node.nodeValue = value;
    return;
  }
  if (target.element.isConnected) target.element.setAttribute(target.attribute, value);
}

function restoreTargets(targets: TranslationTarget[]) {
  targets.forEach((target) => applyValue(target, target.original));
}

function applyCachedTranslations(targets: TranslationTarget[], languageCache: Record<string, string>) {
  targets.forEach((item) => {
    const translated = languageCache[item.original.trim()];
    if (!translated) return;
    const leading = item.original.match(/^\s*/)?.[0] ?? "";
    const trailing = item.original.match(/\s*$/)?.[0] ?? "";
    applyValue(item, `${leading}${translated}${trailing}`);
  });
}

function buildBatches(texts: string[]) {
  const batches: string[][] = [];
  let current: string[] = [];
  let chars = 0;

  for (const text of texts) {
    const nextChars = chars + text.length;
    if (current.length && (current.length >= MAX_BATCH_ITEMS || nextChars > MAX_BATCH_CHARS)) {
      batches.push(current);
      current = [];
      chars = 0;
    }
    current.push(text);
    chars += text.length;
  }

  if (current.length) batches.push(current);
  return batches;
}

async function translateBatches({
  batches,
  target,
  signal,
  onTranslated,
}: {
  batches: string[][];
  target: string;
  signal: AbortSignal;
  onTranslated: (source: string, translated: string) => void;
}) {
  let nextIndex = 0;
  const failure: { error: Error | null } = { error: null };
  let paused = false;
  let incompleteDialect = false;

  const worker = async () => {
    while (!signal.aborted && !paused) {
      const index = nextIndex++;
      if (index >= batches.length) return;
      const batch = batches[index];
      try {
        const result = await requestTranslations(batch, target, signal);
        if (result.incompleteDialect) incompleteDialect = true;
        batch.forEach((source, itemIndex) => onTranslated(source, result.translations[itemIndex] ?? source));
      } catch (error) {
        if (signal.aborted) return;
        if (error instanceof TranslationPaused) {
          paused = true;
          return;
        }
        if (!failure.error) {
          failure.error = error instanceof Error ? error : new Error("Traduction partiellement indisponible");
        }
      }
    }
  };

  const workers = Array.from(
    { length: Math.min(MAX_CONCURRENT_BATCHES, Math.max(1, batches.length)) },
    () => worker()
  );
  await Promise.all(workers);
  return { error: failure.error, incompleteDialect };
}

export function SiteTranslator({ className, tone = "site" }: { className?: string; tone?: "site" | "ghost" }) {
  const pathname = usePathname();
  const routeLanguage = useEditionLanguage();
  const routes = useArticleRoutes();
  const native = routeLanguage === "fr" || routeLanguage === "en-US";
  const { setLocale, editMode } = usePortfolio();
  const [languageCode, setLanguageCode] = useState(routeLanguage);
  const [preferenceMode, setPreferenceMode] = useState<PreferenceMode>("url");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [partialNotice, setPartialNotice] = useState(false);
  const languageRef = useRef(routeLanguage);
  const editModeRef = useRef(false);
  const bootedRef = useRef(false);
  const mutationTimerRef = useRef<number | null>(null);
  const navigationTimerRef = useRef<number | null>(null);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const translatingRef = useRef(false);
  const pendingRootsRef = useRef<Set<ParentNode>>(new Set());
  const previousPathnameRef = useRef(pathname);

  const language = useMemo(() => getSiteLanguage(languageCode), [languageCode]);
  const choices = useMemo(
    () => languageChoices().filter((item) => preferenceMatchesQuery(query, item)),
    [query],
  );
  const automaticVisible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("fr");
    if (!needle) return true;
    return ["automatique", "automatic", "auto", "appareil", "device", "langue"].some((word) => word.includes(needle) || needle.includes(word));
  }, [query]);

  const syncContentLocale = useCallback((code: string) => {
    setLocale(ENGLISH_TARGETS.has(code) ? "en" : "fr");
  }, [setLocale]);

  const translateTargets = useCallback(
    async (targets: TranslationTarget[], target: string, quiet = false, restoreFirst = false) => {
      if (editModeRef.current || isAutomatedVisitor()) return;
      if (!targets.length) return;
      const requestId = ++requestIdRef.current;

      if (!quiet) {
        abortRef.current?.abort();
        abortRef.current = new AbortController();
      }
      const controller = quiet ? new AbortController() : abortRef.current ?? new AbortController();

      if (restoreFirst) restoreTargets(targets);
      publishLanguage(target);

      if (target === DEFAULT_SITE_LANGUAGE) {
        setError(null);
        setPartialNotice(false);
        setBusy(false);
        return;
      }

      if (target !== "ar-maghreb") setPartialNotice(false);

      if (paidTranslationBlocked) {
        setError("Traduction automatique en pause. Le texte original reste affiché.");
        setBusy(false);
        return;
      }

      if (!quiet) { setBusy(true); setError(null); }
      translatingRef.current = true;

      try {
        const cache = loadCache();
        const languageCache = await withEnglishPack(cache, target);
        const unique = Array.from(new Set(targets.map((item) => item.original.trim()).filter(Boolean)));
        const missing = unique.filter((text) => languageCache[text] == null);
        const batches = buildBatches(missing);

        applyCachedTranslations(targets, languageCache);

        const batchOutcome = await translateBatches({
          batches,
          target,
          signal: controller.signal,
          onTranslated: (source, translated) => {
            if (typeof translated === "string" && translated) languageCache[source] = translated;
          },
        });

        if (controller.signal.aborted || languageRef.current !== target || editModeRef.current) return;
        if (!quiet && requestId !== requestIdRef.current) return;

        cache[target] = languageCache;
        saveCache(cache);
        applyCachedTranslations(targets, languageCache);
        publishLanguage(target);

        if (target === "ar-maghreb") {
          const stillFrench = unique.some((text) => {
            const value = languageCache[text];
            if (value == null) return hasTranslatableProse(text);
            return value === text && hasTranslatableProse(text);
          });
          setPartialNotice(stillFrench || batchOutcome.incompleteDialect);
        } else {
          setPartialNotice(false);
        }

        if (paidTranslationBlocked) {
          setError("Traduction automatique en pause. Le texte original reste affiché.");
        } else if (batchOutcome.error?.name === "BurstLimited") {
          setError(batchOutcome.error.message);
        } else if (batchOutcome.error) {
          setError("Certaines parties n’ont pas encore pu être traduites. Le reste de la page reste utilisable.");
        }
      } finally {
        translatingRef.current = false;
        if (editModeRef.current) restoreDocument();
        if (!quiet && requestId === requestIdRef.current) setBusy(false);
      }
    },
    []
  );

  // The English shell is native. Only request missing article text.
  useEffect(() => {
    if (routeLanguage !== "en-US" || editMode || isAutomatedVisitor()) return;
    setError(null);
    const timer = window.setTimeout(() => {
      const blocks = Array.from(document.querySelectorAll('[data-auto-article="en"]'));
      if (blocks.length) void translateTargets(collectTargetsFromRoots(blocks), routeLanguage);
    }, 80);
    return () => { window.clearTimeout(timer); abortRef.current?.abort(); };
  }, [pathname, routeLanguage, editMode, translateTargets]);

  const translateCurrentPage = useCallback(
    async (target: string, quiet = false) => {
      if (editModeRef.current) {
        restoreDocument();
        publishLanguage(DEFAULT_SITE_LANGUAGE);
        return;
      }
      const targets = collectTargets();
      await translateTargets(targets, target, quiet, true);
    },
    [translateTargets]
  );

  const translatePendingRoots = useCallback(async () => {
    if (native || editModeRef.current || paidTranslationBlocked || languageRef.current === DEFAULT_SITE_LANGUAGE || translatingRef.current) return;
    const roots = Array.from(pendingRootsRef.current);
    pendingRootsRef.current.clear();
    if (!roots.length) return;
    const targets = collectTargetsFromRoots(roots);
    await translateTargets(targets, languageRef.current, true, false);
  }, [translateTargets]);

  useEffect(() => {
    if (pathname.startsWith("/behind-the-glass")) return;
    languageRef.current = routeLanguage;
    publishLanguage(routeLanguage);
    if (native || isAutomatedVisitor()) return;
    bootedRef.current = true;
    const timer = window.setTimeout(() => void translateCurrentPage(routeLanguage), 40);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
    // Resolved once per page load. Client navigations keep the same choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    editModeRef.current = editMode;
    if (!bootedRef.current) return;
    if (editMode) {
      abortRef.current?.abort();
      setPartialNotice(false);
      restoreDocument();
      publishLanguage(DEFAULT_SITE_LANGUAGE);
      return;
    }
    if (languageRef.current !== DEFAULT_SITE_LANGUAGE && !paidTranslationBlocked) {
      window.setTimeout(() => void translateCurrentPage(languageRef.current, true), 40);
    }
  }, [editMode, translateCurrentPage]);

  useEffect(() => {
    if (previousPathnameRef.current === pathname) return;
    previousPathnameRef.current = pathname;
    if (native || editModeRef.current || paidTranslationBlocked || languageRef.current === DEFAULT_SITE_LANGUAGE) return;
    if (navigationTimerRef.current) window.clearTimeout(navigationTimerRef.current);
    if (mutationTimerRef.current) window.clearTimeout(mutationTimerRef.current);
    pendingRootsRef.current.clear();
    navigationTimerRef.current = window.setTimeout(() => {
      void translateCurrentPage(languageRef.current, true);
    }, 120);
  }, [pathname, translateCurrentPage]);

  useEffect(() => {
    if (native) return;
    const observer = new MutationObserver((records) => {
      if (native || editModeRef.current || paidTranslationBlocked || languageRef.current === DEFAULT_SITE_LANGUAGE || translatingRef.current) return;

      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            pendingRootsRef.current.add(node as Element);
          } else if (node.nodeType === Node.TEXT_NODE && node.parentElement) {
            pendingRootsRef.current.add(node.parentElement);
          }
        }
      }

      if (!pendingRootsRef.current.size) return;
      if (mutationTimerRef.current) window.clearTimeout(mutationTimerRef.current);
      mutationTimerRef.current = window.setTimeout(() => {
        void translatePendingRoots();
      }, 260);
    });

    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      if (mutationTimerRef.current) window.clearTimeout(mutationTimerRef.current);
      if (navigationTimerRef.current) window.clearTimeout(navigationTimerRef.current);
    };
  }, [translatePendingRoots]);

  const chooseLanguage = (next: string) => {
    const manual = next !== AUTOMATIC_LANGUAGE;
    const resolved = manual
      ? next
      : resolveDisplayLanguage({
          urlLang: null,
          stored: { mode: "auto" },
          browserLanguages: readBrowserLanguages(),
        }).code;
    writePreference(manual ? { mode: "manual", code: resolved } : { mode: "auto" });
    const current = window.location;
    window.location.assign(languageUrl(current.pathname + current.search + current.hash, resolved,routes));
  };

  const menuTone = tone === "ghost" ? "focus:bg-[#e7d3ae]/10" : "focus:bg-cyan-100/[0.08]";
  const activeTone = tone === "ghost" ? "bg-[#e7d3ae]/12 text-[#f6efe4]" : "bg-cyan-100/[0.09] text-cyan-50";

  return (
    <div className={cn("relative", className)} data-no-translate="true" translate="no" data-language-mode={preferenceMode} data-language={languageCode}>
      {error && !editMode && <div role="status" className="fixed inset-x-3 bottom-4 z-[110] mx-auto max-w-md rounded-xl bg-zinc-950 px-4 py-3 text-center text-xs text-amber-100 pointer-events-none">
        {languageCode === "pl" ? "Tłumaczenie jest niepełne. Część tekstu może być po francusku." :
         languageCode === "es" ? "Traducción incompleta. Parte del texto puede aparecer en francés." :
         "Translation incomplete. Some text may appear in French."}
      </div>}
      <noscript><a href={languageUrl(pathname, "en",routes)} hrefLang="en">English</a> · <a href={languageUrl(pathname,"fr",routes)} hrefLang="fr">Français</a></noscript>
      {partialNotice && !editMode && (
        <p
          role="status"
          data-no-translate="true"
          translate="no"
          className="pointer-events-none fixed left-1/2 z-30 w-max max-w-[min(92vw,36rem)] -translate-x-1/2 rounded-full border border-white/10 bg-[#031014]/80 px-3 py-1 text-center text-[10px] leading-snug text-zinc-200/90 shadow-lg backdrop-blur-md"
          style={{ top: "calc(var(--chrome-top) + 0.35rem)" }}
        >
          Traduction partielle : une partie du texte reste en français. جزء من النص يبقى بالفرنسية.
        </p>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(
              "translation-trigger inline-flex max-w-full items-center gap-2 text-zinc-100 transition-colors",
              tone === "ghost"
                ? "ghost-tone h-10 rounded-full px-3.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f6efe4]"
                : "glass-chip inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold tracking-wide text-zinc-100 transition hover:bg-white/10 sm:h-9 sm:gap-1.5 sm:px-3 sm:text-xs"
            )}
            aria-label={preferenceMode === "auto"
              ? `Langue automatique : ${language.nativeLabel}. Automatic language`
              : `${routeLanguage==="en-US"?"Language":"Langue"} · ${language.nativeLabel}`}
            title={preferenceMode === "auto" ? "Automatique — langue de l’appareil" : language.nativeLabel}
          >
            {busy ? (
              <LoaderCircle className={cn("h-3.5 w-3.5 animate-spin", tone === "ghost" ? "text-[#e7d3ae]" : "text-cyan-200")} />
            ) : tone === "ghost" ? <Languages className="h-3.5 w-3.5 text-[#e7d3ae]" /> : null}
            <span aria-hidden className="text-[13px] leading-none">{language.flag}</span>
            <span className={cn("max-w-[7.5rem] truncate", tone === "ghost" ? "inline" : "site-language-label inline")}>
              {tone === "ghost" && languageCode === "fr" && preferenceMode !== "auto" ? "Traduire" : language.nativeLabel}
            </span>
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          sideOffset={9}
          data-no-translate="true"
          translate="no"
          className={cn(
            "translation-menu max-h-[min(60dvh,24rem)] w-[min(92vw,20rem)] overflow-y-auto overflow-x-hidden p-1.5 shadow-2xl",
            tone === "ghost"
              ? "ghost-tone border-[#d6ba8c]/30 bg-[#07080e]/95"
              : "border-cyan-100/15 bg-[#031014]/94"
          )}
        >
          <div className="px-2.5 pb-2 pt-1.5">
            <div className={cn("text-[10px] font-semibold uppercase tracking-[0.2em]", tone === "ghost" ? "text-[#e7d3ae]/70" : "text-cyan-100/45")}>
              {routeLanguage==="en-US" ? "Language" : "Langue"}
            </div>
            <div className="mt-1 text-[11px] leading-snug text-zinc-400">
              {routeLanguage==="en-US" ? "English and French editions" : "Éditions française et anglaise"}
            </div>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
              placeholder="Rechercher · Search"
              aria-label="Rechercher une langue. Search for a language"
              className="translation-search mt-2 h-9 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-[13px] text-zinc-100 outline-none placeholder:text-zinc-500"
            />
          </div>
          {automaticVisible && (
            <DropdownMenuItem
              onSelect={() => chooseLanguage(AUTOMATIC_LANGUAGE)}
              className={cn("min-h-10 cursor-pointer justify-between px-2.5 py-2", menuTone, preferenceMode === "auto" && activeTone)}
            >
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium">{routeLanguage==="en-US"?"Use device language":"Utiliser la langue de l’appareil"}</span>
                <span className="block truncate text-[10px] text-zinc-500">Automatic — device language</span>
              </span>
              {preferenceMode === "auto" && <Check className={cn("h-3.5 w-3.5 shrink-0", tone === "ghost" ? "text-[#e7d3ae]" : "text-cyan-200")} />}
            </DropdownMenuItem>
          )}
          {choices.map((item) => {
            const active = item.code === languageCode && preferenceMode !== "auto";
            return (
              <DropdownMenuItem
                key={item.code}
                onSelect={() => chooseLanguage(item.code)}
                className={cn("min-h-10 cursor-pointer justify-between px-2.5 py-2", menuTone, active && activeTone)}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="text-base leading-none">{item.flag}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium">{item.label}</span>
                    {item.nativeLabel !== item.label && (
                      <span className="block truncate text-[10px] text-zinc-500">{item.nativeLabel}</span>
                    )}
                  </span>
                </span>
                {active && <Check className={cn("h-3.5 w-3.5 shrink-0", tone === "ghost" ? "text-[#e7d3ae]" : "text-cyan-200")} />}
              </DropdownMenuItem>
            );
          })}
          {error && (
            <div className="mx-1 mt-1 rounded-xl border border-amber-300/15 bg-amber-300/[0.07] px-2.5 py-2 text-[10px] leading-relaxed text-amber-100/80">
              {error}
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
