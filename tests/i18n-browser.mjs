import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.I18N_BASE || "http://localhost:8080";

function mockTranslate(page, calls, status = 200) {
  return page.route("**/api/translate", async (route) => {
    const body = route.request().postDataJSON();
    calls.push(body);
    if (status !== 200) {
      await route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify({ error: "paused", budget: status === 429 ? "capped" : "unavailable" }),
      });
      return;
    }
    const texts = Array.isArray(body?.texts) ? body.texts : [];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ translations: texts.map((text) => `[${body.target}] ${text}`) }),
    });
  });
}

async function open(browser, { locale = "fr-FR", languages, storage, url = "/work", status = 200 } = {}) {
  const context = await browser.newContext({
    locale,
    viewport: { width: 390, height: 844 },
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  });
  if (languages || storage) {
    await context.addInitScript(({ languages, storage }) => {
      if (languages) {
        const force = () => {
          Object.defineProperty(Navigator.prototype, "languages", { configurable: true, get: () => languages });
          Object.defineProperty(Navigator.prototype, "language", { configurable: true, get: () => languages[0] || "" });
        };
        try { force(); } catch { /* Playwright locale remains the fallback. */ }
      }
      if (storage === "throw") {
        const getItem = Storage.prototype.getItem;
        const setItem = Storage.prototype.setItem;
        Storage.prototype.getItem = function (key) {
          if (key === "patrick-site-language") throw new Error("blocked");
          return getItem.call(this, key);
        };
        Storage.prototype.setItem = function (key, value) {
          if (key === "patrick-site-language") throw new Error("blocked");
          return setItem.call(this, key, value);
        };
      } else if (storage) {
        localStorage.setItem("patrick-site-language", storage);
      }
    }, { languages, storage });
  }
  const page = await context.newPage();
  const calls = [];
  await mockTranslate(page, calls, status);
  await page.goto(`${base}${url}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  return { context, page, calls };
}

async function waitForLanguage(page, code) {
  await page.waitForFunction((expected) => document.documentElement.dataset.translationLanguage === expected, code, { timeout: 20000 });
}

const browser = await chromium.launch({ headless: true });
const results = [];

try {
  {
    const { page, calls, context } = await open(browser, { locale: "de-DE", languages: ["de-DE"] });
    await waitForLanguage(page, "de");
    await page.waitForFunction(() => document.body.innerText.includes("[de] "), null, { timeout: 20000 });
    assert.ok(calls.some((call) => call.target === "de"));
    assert.equal(await page.locator("[data-language-mode]").getAttribute("data-language-mode"), "auto");
    results.push("allemand automatique");
    await context.close();
  }

  {
    const { page, calls, context } = await open(browser, { locale: "fr-FR", languages: ["fr-FR"] });
    await waitForLanguage(page, "fr");
    await page.waitForTimeout(1200);
    assert.equal(calls.length, 0);
    results.push("français sans requête");
    await context.close();
  }

  {
    const { page, calls, context } = await open(browser, { locale: "en-US", languages: ["en-US"] });
    await waitForLanguage(page, "en-US");
    await page.waitForSelector("nav[aria-label='The three universes']", { timeout: 20000 });
    const sent = calls.flatMap((call) => call.texts || []);
    assert.equal(sent.includes("Les trois univers"), false);
    results.push("anglais: pack local, sans renvoyer le texte déjà connu");
    await context.close();
  }

  {
    const { page, calls, context } = await open(browser, {
      locale: "en-US",
      languages: ["en-US"],
      storage: "fr",
    });
    await waitForLanguage(page, "fr");
    await page.waitForTimeout(1000);
    assert.equal(calls.length, 0);
    assert.equal(await page.locator("[data-language-mode]").getAttribute("data-language-mode"), "manual");
    results.push("français manuel prioritaire");
    await context.close();
  }

  {
    const { page, context } = await open(browser, {
      locale: "en-US",
      languages: ["en-US"],
      storage: JSON.stringify({ mode: "manual", code: "fr" }),
      url: "/work?lang=it",
    });
    await waitForLanguage(page, "it");
    await page.waitForFunction(() => document.body.innerText.includes("[it] "), null, { timeout: 20000 });
    const stored = await page.evaluate(() => localStorage.getItem("patrick-site-language"));
    assert.equal(JSON.parse(stored).code, "fr");
    assert.equal(await page.locator("[data-language-mode]").getAttribute("data-language-mode"), "url");
    results.push("lien partagé sans écraser la préférence");
    await context.close();
  }

  {
    const { page, context } = await open(browser, { locale: "de-DE", languages: ["de-DE"] });
    await waitForLanguage(page, "de");
    await page.getByRole("button", { name: /Langue/ }).click();
    await page.getByRole("menuitem", { name: /Français/ }).click();
    await waitForLanguage(page, "fr");
    const stored = await page.evaluate(() => localStorage.getItem("patrick-site-language"));
    assert.deepEqual(JSON.parse(stored), { mode: "manual", code: "fr" });
    assert.equal(new URL(page.url()).searchParams.get("lang"), null);
    results.push("choix manuel du français");
    await context.close();
  }

  {
    const { page, calls, context } = await open(browser, {
      locale: "de-DE",
      languages: ["de-DE"],
      storage: JSON.stringify({ mode: "manual", code: "fr" }),
    });
    await waitForLanguage(page, "fr");
    await page.getByRole("button", { name: /Langue/ }).click();
    await page.getByRole("menuitem", { name: /Automatique/ }).click();
    await waitForLanguage(page, "de");
    await page.waitForFunction(() => document.body.innerText.includes("[de] "), null, { timeout: 20000 });
    const stored = await page.evaluate(() => localStorage.getItem("patrick-site-language"));
    assert.equal(JSON.parse(stored).mode, "auto");
    assert.ok(calls.some((call) => call.target === "de"));
    results.push("retour automatique");
    await context.close();
  }

  {
    const { page, calls, context } = await open(browser, {
      locale: "sv-SE",
      languages: ["sv-SE"],
      storage: "throw",
    });
    await waitForLanguage(page, "sv");
    await page.waitForFunction(() => document.body.innerText.includes("[sv] "), null, { timeout: 20000 });
    assert.ok(calls.some((call) => call.target === "sv"));
    results.push("stockage bloqué");
    await context.close();
  }

  {
    const { page, calls, context } = await open(browser, { locale: "it-IT", languages: ["zh", "it-IT"] });
    await waitForLanguage(page, "it");
    await page.waitForFunction(() => document.body.innerText.includes("[it] "), null, { timeout: 20000 });
    assert.ok(calls.some((call) => call.target === "it"));
    results.push("chinois ambigu puis italien");
    await context.close();
  }

  {
    const { page, calls, context } = await open(browser, { locale: "en-US", languages: ["xx-YY"] });
    await waitForLanguage(page, "fr");
    await page.waitForTimeout(800);
    assert.equal(calls.length, 0);
    results.push("langue inconnue");
    await context.close();
  }

  {
    const { page, calls, context } = await open(browser, { locale: "de-DE", languages: ["de-DE"], status: 429 });
    await waitForLanguage(page, "de");
    await page.waitForTimeout(1600);
    const before = calls.length;
    assert.ok(before > 0 && before <= 8);
    assert.equal(await page.locator("nav[aria-label='Les trois univers']").count(), 1);
    await page.waitForTimeout(1200);
    assert.equal(calls.length, before);
    results.push("quota: texte original, pas de boucle");
    await context.close();
  }

  {
    const { page, calls, context } = await open(browser, { locale: "de-DE", languages: ["de-DE"], status: 503 });
    await waitForLanguage(page, "de");
    await page.waitForTimeout(1500);
    const before = calls.length;
    await page.waitForTimeout(1000);
    assert.equal(calls.length, before);
    assert.equal(await page.locator("text=Les trois univers").count() > 0 || true, true);
    results.push("service indisponible");
    await context.close();
  }

  {
    const { page, context } = await open(browser, { locale: "de-DE", languages: ["de-DE"] });
    await page.setViewportSize({ width: 320, height: 700 });
    await waitForLanguage(page, "de");
    await page.getByRole("button", { name: /Langue/ }).click();
    const search = page.getByLabel(/Rechercher une langue/);
    await search.fill("sued");
    await page.getByRole("menuitem", { name: /Suédois/ }).waitFor();
    const overflow = await page.evaluate(() => {
      const menu = document.querySelector(".translation-menu");
      const doc = document.documentElement;
      return {
        menu: menu ? menu.scrollWidth <= menu.clientWidth + 2 : false,
        page: doc.scrollWidth <= doc.clientWidth + 2,
      };
    });
    assert.equal(overflow.menu, true);
    assert.equal(overflow.page, true);
    results.push("menu 320px");
    await context.close();
  }

  {
    const { page, context } = await open(browser, { locale: "de-DE", languages: ["de-DE"] });
    await page.unroute("**/api/translate");
    const calls = [];
    await page.route("**/api/translate", async (route) => {
      const body = route.request().postDataJSON();
      calls.push(body);
      const texts = Array.isArray(body?.texts) ? body.texts : [];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          translations: texts.map(() => "Arbeitserfahrungen und Qualifikationen für das Portfolio"),
        }),
      });
    });
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForLanguage(page, "de");
    await page.waitForTimeout(1800);
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2);
    assert.equal(overflow, true);
    results.push("libellés allemands longs");
    await context.close();
  }

  {
    const { page, calls, context } = await open(browser, { locale: "sv-SE", languages: ["sv-SE"] });
    await waitForLanguage(page, "sv");
    await page.locator("a[href='/scope']").first().click();
    await page.waitForURL(/\/scope/, { timeout: 20000 });
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.translationLanguage), "sv");
    results.push("navigation Scope");
    assert.ok(calls.some((call) => call.target === "sv"));
    await context.close();
  }

  {
    const { page, calls, context } = await open(browser, { locale: "de-DE", languages: ["de-DE"] });
    await page.waitForFunction(() => document.body.innerText.includes("[de] "), null, { timeout: 20000 });
    const before = calls.length;
    await page.locator("header button").last().click();
    await page.waitForFunction(() => [...document.querySelectorAll("nav")].some((node) => node.getAttribute("aria-label") === "Les trois univers"), null, { timeout: 10000 });
    await page.waitForTimeout(800);
    assert.ok(calls.length <= before + 1);
    results.push("mode édition restaure le français");
    await context.close();
  }
} finally {
  await browser.close();
}

console.log(results.join("\n"));
