export type SiteLanguage = {
  code: string;
  label: string;
  nativeLabel: string;
  flag: string;
};

/**
 * Public translation choices.
 * The source site remains French. Other choices are a display layer only
 * and are never written into portfolio content.
 *
 * English stays one option. Standard Arabic is separate from Maghrebi Arabic
 * so a generic `ar` preference never becomes a regional dialect.
 */
export const SITE_LANGUAGES: SiteLanguage[] = [
  { code: "fr", label: "Français", nativeLabel: "Français", flag: "🇫🇷" },
  { code: "pl", label: "Polonais", nativeLabel: "Polski", flag: "🇵🇱" },
  { code: "en-US", label: "Anglais", nativeLabel: "English", flag: "🇺🇸" },
  { code: "es", label: "Espagnol", nativeLabel: "Español", flag: "🇪🇸" },
  { code: "tr", label: "Turc", nativeLabel: "Türkçe", flag: "🇹🇷" },
  { code: "vi", label: "Vietnamien", nativeLabel: "Tiếng Việt", flag: "🇻🇳" },
  { code: "ar", label: "Arabe standard", nativeLabel: "العربية", flag: "🌍" },
  { code: "ar-maghreb", label: "Arabe", nativeLabel: "العربية المغاربية", flag: "🌍" },
  { code: "ru", label: "Russe", nativeLabel: "Русский", flag: "🇷🇺" },
  { code: "el", label: "Grec", nativeLabel: "Ελληνικά", flag: "🇬🇷" },
  { code: "zh-CN", label: "Chinois simplifié", nativeLabel: "简体中文", flag: "🇨🇳" },
  { code: "zh-TW", label: "Chinois traditionnel", nativeLabel: "繁體中文", flag: "🇹🇼" },
  { code: "ja", label: "Japonais", nativeLabel: "日本語", flag: "🇯🇵" },
  { code: "ko", label: "Coréen", nativeLabel: "한국어", flag: "🇰🇷" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी", flag: "🇮🇳" },
  { code: "bn", label: "Bengali", nativeLabel: "বাংলা", flag: "🇮🇳" },
  { code: "ta", label: "Tamoul", nativeLabel: "தமிழ்", flag: "🇮🇳" },
  { code: "pa", label: "Pendjabi", nativeLabel: "ਪੰਜਾਬੀ", flag: "🇮🇳" },
  { code: "ne", label: "Népalais", nativeLabel: "नेपाली", flag: "🇳🇵" },
  { code: "sa", label: "Sanskrit", nativeLabel: "संस्कृतम्", flag: "🇮🇳" },
  { code: "ha", label: "Haoussa (Niger)", nativeLabel: "Hausa", flag: "🇳🇪" },
  { code: "pt-PT", label: "Portugais", nativeLabel: "Português", flag: "🇵🇹" },
  { code: "de", label: "Allemand", nativeLabel: "Deutsch", flag: "🇩🇪" },
  { code: "it", label: "Italien", nativeLabel: "Italiano", flag: "🇮🇹" },
  { code: "nl", label: "Néerlandais", nativeLabel: "Nederlands", flag: "🇳🇱" },
  { code: "sv", label: "Suédois", nativeLabel: "Svenska", flag: "🇸🇪" },
  { code: "da", label: "Danois", nativeLabel: "Dansk", flag: "🇩🇰" },
  { code: "nb", label: "Norvégien bokmål", nativeLabel: "Norsk bokmål", flag: "🇳🇴" },
  { code: "fi", label: "Finnois", nativeLabel: "Suomi", flag: "🇫🇮" },
  { code: "ro", label: "Roumain", nativeLabel: "Română", flag: "🇷🇴" },
  { code: "cs", label: "Tchèque", nativeLabel: "Čeština", flag: "🇨🇿" },
  { code: "uk", label: "Ukrainien", nativeLabel: "Українська", flag: "🇺🇦" },
  { code: "id", label: "Indonésien", nativeLabel: "Bahasa Indonesia", flag: "🇮🇩" },
  { code: "th", label: "Thaï", nativeLabel: "ภาษาไทย", flag: "🇹🇭" },
];

export const SITE_LANGUAGE_CODES = new Set(SITE_LANGUAGES.map((language) => language.code));
export const DEFAULT_SITE_LANGUAGE = "fr";
// Stable version, not a random cache buster: one URL per language and card revision.
export const LOCALIZED_SHARE_VERSION = "16";
export const SITE_LANGUAGE_STORAGE_KEY = "patrick-site-language";
export const AUTOMATIC_LANGUAGE = "auto";

const MAGHREB_REGIONS = new Set(["ma", "dz", "tn", "ly", "mr"]);

export type LanguagePreference =
  | { mode: "manual"; code: string }
  | { mode: "auto" };

export type LanguageSource = "url" | "manual" | "browser" | "fallback";

export function getSiteLanguage(code: string | null | undefined): SiteLanguage {
  return SITE_LANGUAGES.find((language) => language.code === code) ?? SITE_LANGUAGES[0];
}

/** Site code → Google Cloud Translation standard NMT code. */
export function googleLanguageCode(target: string) {
  if (target === "en-GB" || target === "en-US") return "en";
  if (target === "pt-PT") return "pt";
  if (target === "nb") return "no";
  return target;
}

function fold(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr");
}

export function languageChoices() {
  const french = SITE_LANGUAGES[0];
  const rest = SITE_LANGUAGES.slice(1).sort((a, b) => a.label.localeCompare(b.label, "fr"));
  return [french, ...rest];
}

/** BCP 47 tag → one supported site language, or null when the tag is ambiguous or unknown. */
export function canonicalSiteLanguage(input: string | null | undefined): string | null {
  if (!input) return null;
  const raw = input.trim().replace(/_/g, "-");
  if (!raw || raw === "*") return null;
  const lower = raw.toLowerCase();
  if (SITE_LANGUAGE_CODES.has(raw)) return raw;
  if (lower === "en-gb") return "en-US";

  const [primary, second, third] = lower.split("-");
  if (!primary || primary.length < 2) return null;

  if (primary === "zh") {
    const traditional = lower.includes("hant") || second === "tw" || second === "hk" || second === "mo" || third === "hant";
    const simplified = lower.includes("hans") || second === "cn" || second === "sg" || third === "hans";
    if (traditional) return "zh-TW";
    if (simplified) return "zh-CN";
    return null;
  }

  if (primary === "ar") {
    if (second && MAGHREB_REGIONS.has(second)) return "ar-maghreb";
    return "ar";
  }

  if (primary === "en") return "en-US";
  if (primary === "fr") return "fr";
  if (primary === "pt") return "pt-PT";
  if (primary === "nb" || primary === "no") return "nb";
  if (primary === "nn") return null;
  if (primary === "in") return "id";

  if (SITE_LANGUAGE_CODES.has(primary)) return primary;
  return null;
}

export function languageFromParam(value: string | null | undefined) {
  return canonicalSiteLanguage(value);
}

/** Language carried by a shared link. French and unknown values stay unmarked. */
export function shareLanguageFromParam(value: string | null | undefined) {
  const lang = canonicalSiteLanguage(value);
  if (!lang || lang === DEFAULT_SITE_LANGUAGE) return null;
  return lang;
}

export function documentLanguage(code: string) {
  if (code === "en-US") return "en";
  if (code === "zh-CN") return "zh-Hans";
  if (code === "zh-TW") return "zh-Hant";
  if (code === "pt-PT") return "pt-PT";
  if (code === "ar" || code === "ar-maghreb") return "ar";
  return code || "fr";
}

export function languageDirection(code: string): "ltr" | "rtl" {
  return code === "ar" || code === "ar-maghreb" ? "rtl" : "ltr";
}

export function matchBrowserLanguages(tags: readonly string[]) {
  for (const tag of tags) {
    const code = canonicalSiteLanguage(tag);
    if (code) return code;
  }
  return DEFAULT_SITE_LANGUAGE;
}

export function parseStoredPreference(raw: string | null | undefined): LanguagePreference | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as { mode?: string; code?: string };
      if (parsed.mode === "auto") return { mode: "auto" };
      if (parsed.mode === "manual") {
        const code = canonicalSiteLanguage(parsed.code);
        if (code) return { mode: "manual", code };
      }
    } catch {
      return null;
    }
    return null;
  }
  const code = canonicalSiteLanguage(trimmed);
  return code ? { mode: "manual", code } : null;
}

export function serializePreference(preference: LanguagePreference) {
  return JSON.stringify(preference);
}

export function resolveDisplayLanguage({
  urlLang,
  stored,
  browserLanguages,
}: {
  urlLang: string | null | undefined;
  stored: LanguagePreference | null;
  browserLanguages: readonly string[];
}): { code: string; source: LanguageSource } {
  const fromUrl = languageFromParam(urlLang);
  if (fromUrl) return { code: fromUrl, source: "url" };
  if (stored?.mode === "manual") return { code: stored.code, source: "manual" };
  const detected = matchBrowserLanguages(browserLanguages);
  if (detected !== DEFAULT_SITE_LANGUAGE) return { code: detected, source: "browser" };
  const askedFrench = browserLanguages.some((tag) => canonicalSiteLanguage(tag) === "fr");
  return { code: DEFAULT_SITE_LANGUAGE, source: askedFrench ? "browser" : "fallback" };
}

export function preferenceMatchesQuery(query: string, language: SiteLanguage) {
  const needle = fold(query.trim());
  if (!needle) return true;
  return [language.label, language.nativeLabel, language.code]
    .some((value) => fold(value).includes(needle));
}

/** Standalone universe names. Longer sentences that merely mention them are left to the caller. */
const PROTECTED_BRAND_LETTERS = new Set(["Notes", "Scope", "Work", "Light", "Lights"]);

export function isProtectedBrandLabel(value: string) {
  const letters = value.normalize("NFC").replace(/[^\p{L}]/gu, "");
  return PROTECTED_BRAND_LETTERS.has(letters);
}
