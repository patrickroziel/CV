import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SITE_LANGUAGES,
  canonicalSiteLanguage,
  googleLanguageCode,
  languageChoices,
  matchBrowserLanguages,
  parseStoredPreference,
  preferenceMatchesQuery,
  resolveDisplayLanguage,
  serializePreference,
  shareLanguageFromParam,
  isProtectedBrandLabel,
} from "../src/lib/site-translation";

test("keeps every previous language and the required additions", () => {
  const codes = new Set(SITE_LANGUAGES.map((language) => language.code));
  for (const code of ["fr", "pl", "en-US", "es", "tr", "vi", "ar-maghreb", "ru", "el", "zh-CN", "ja", "hi", "bn", "ta", "pa", "ne", "sa", "ha", "pt-PT", "sv", "nl", "de", "it", "da", "nb", "fi", "ro", "cs", "uk", "ko", "id", "zh-TW", "th", "ar"]) {
    assert.equal(codes.has(code), true, code);
  }
  const arabic = SITE_LANGUAGES.find((language) => language.code === "ar-maghreb");
  const standard = SITE_LANGUAGES.find((language) => language.code === "ar");
  assert.equal(arabic?.label, "Arabe");
  assert.equal(arabic?.nativeLabel, "العربية المغاربية");
  assert.equal(standard?.label, "Arabe standard");
  assert.equal(standard?.nativeLabel, "العربية");
});

test("orders French first, then the French labels", () => {
  const labels = languageChoices().map((language) => language.label);
  assert.equal(labels[0], "Français");
  const rest = labels.slice(1);
  assert.deepEqual(rest, [...rest].sort((a, b) => a.localeCompare(b, "fr")));
});

test("normalizes browser tags without inventing a dialect", () => {
  const cases: Array<[string, string | null]> = [
    ["en", "en-US"],
    ["en-US", "en-US"],
    ["en-GB", "en-US"],
    ["en-AU", "en-US"],
    ["fr-CA", "fr"],
    ["fr-FR", "fr"],
    ["de-AT", "de"],
    ["nl-BE", "nl"],
    ["pt-BR", "pt-PT"],
    ["pt-PT", "pt-PT"],
    ["sv-SE", "sv"],
    ["it-IT", "it"],
    ["es-MX", "es"],
    ["el-GR", "el"],
    ["zh-CN", "zh-CN"],
    ["zh-Hans", "zh-CN"],
    ["zh-TW", "zh-TW"],
    ["zh-HK", "zh-TW"],
    ["zh-Hant", "zh-TW"],
    ["zh", null],
    ["ar", "ar"],
    ["ar-EG", "ar"],
    ["ar-MA", "ar-maghreb"],
    ["ar-DZ", "ar-maghreb"],
    ["nn-NO", null],
    ["nb-NO", "nb"],
    ["no", "nb"],
    ["in", "id"],
    ["xx-YY", null],
  ];
  for (const [input, expected] of cases) {
    assert.equal(canonicalSiteLanguage(input), expected, input);
  }
});

test("maps site codes to Google NMT codes", () => {
  assert.equal(googleLanguageCode("en-US"), "en");
  assert.equal(googleLanguageCode("pt-PT"), "pt");
  assert.equal(googleLanguageCode("nb"), "no");
  assert.equal(googleLanguageCode("zh-TW"), "zh-TW");
  assert.equal(googleLanguageCode("zh-CN"), "zh-CN");
  assert.equal(googleLanguageCode("de"), "de");
  assert.equal(googleLanguageCode("ar"), "ar");
  assert.equal(googleLanguageCode("ar-maghreb"), "ar-maghreb");
});

test("skips an ambiguous tag and uses the next browser language", () => {
  assert.equal(matchBrowserLanguages(["zh", "de-DE", "fr-FR"]), "de");
  assert.equal(matchBrowserLanguages(["nn", "xx"]), "fr");
  assert.equal(matchBrowserLanguages(["fr-BE", "en-US"]), "fr");
});

test("resolves url, then manual choice, then the browser, then French", () => {
  assert.deepEqual(
    resolveDisplayLanguage({ urlLang: "it", stored: { mode: "manual", code: "fr" }, browserLanguages: ["en-US"] }),
    { code: "it", source: "url" },
  );
  assert.deepEqual(
    resolveDisplayLanguage({ urlLang: null, stored: { mode: "manual", code: "fr" }, browserLanguages: ["en-US"] }),
    { code: "fr", source: "manual" },
  );
  assert.deepEqual(
    resolveDisplayLanguage({ urlLang: "nope", stored: { mode: "auto" }, browserLanguages: ["sv-SE", "en"] }),
    { code: "sv", source: "browser" },
  );
  assert.deepEqual(
    resolveDisplayLanguage({ urlLang: null, stored: null, browserLanguages: ["xx"] }),
    { code: "fr", source: "fallback" },
  );
  assert.equal(shareLanguageFromParam("fr"), null);
  assert.equal(shareLanguageFromParam("it-IT"), "it");
});

test("reads a legacy stored code as a manual choice and keeps automatic distinct", () => {
  assert.deepEqual(parseStoredPreference("en-GB"), { mode: "manual", code: "en-US" });
  assert.deepEqual(parseStoredPreference("fr"), { mode: "manual", code: "fr" });
  assert.deepEqual(parseStoredPreference(serializePreference({ mode: "auto" })), { mode: "auto" });
  assert.equal(parseStoredPreference("{"), null);
  assert.equal(parseStoredPreference(null), null);
});

test("search matches the French name, the native name and the code without accents", () => {
  const swedish = SITE_LANGUAGES.find((language) => language.code === "sv");
  assert.ok(swedish);
  assert.equal(preferenceMatchesQuery("sued", swedish), true);
  assert.equal(preferenceMatchesQuery("Svenska", swedish), true);
  assert.equal(preferenceMatchesQuery("sv", swedish), true);
  assert.equal(preferenceMatchesQuery("italien", swedish), false);
});

test("the paid route reserves a budget and does not fall through to a second model", () => {
  const source = readFileSync(new URL("../src/lib/server/translation-handler.ts", import.meta.url), "utf8");
  assert.equal(source.includes("preferLlm"), false);
  assert.equal(source.includes("await callDialectGemini"), false);
  assert.match(source, /dialect: "cache-only"/);
  assert.match(source, /reserveTranslationChars\(/);
  assert.match(source, /useLlm:\s*false/);
  assert.match(source, /reservation === "capped"[\s\S]*translations:/);
  const dialectAt = source.indexOf("if (isDialectTarget(target))");
  const reserveAt = source.indexOf("const reservation = await reserveTranslationChars");
  const googleAt = source.lastIndexOf("await callTranslationApi");
  assert.ok(dialectAt > 0 && reserveAt > dialectAt && googleAt > reserveAt);
  const client = readFileSync(new URL("../src/components/translation/SiteTranslator.tsx", import.meta.url), "utf8");
  assert.match(client, /response\.status === 429 && Array\.isArray\(payload\.translations\)/);
  assert.match(client, /isProtectedBrandLabel\(value\)/);
  assert.match(client, /\.rich-link-card-host/);
});

test("standalone universe names are not sent for translation", () => {
  for (const label of ["Notes", "Scope", "Work", "Light", "Lights", " · Notes", " · Work"]) {
    assert.equal(isProtectedBrandLabel(label), true, label);
  }
  assert.equal(isProtectedBrandLabel("Scope — Décryptages, récits et analyses"), false);
  assert.equal(isProtectedBrandLabel("Portfolio, CV et compétences"), false);
  assert.equal(isProtectedBrandLabel("Un texte qui mentionne Notes au passage"), false);
});
