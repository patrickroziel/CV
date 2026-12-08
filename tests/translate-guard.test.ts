import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  billableChars,
  dialectCoverageComplete,
  hasTranslatableProse,
  planTranslation,
  stitchTranslations,
} from "../src/lib/translation-shield";
import { gateTranslateRequest, type TranslateBucket } from "../src/lib/translate-guard";

const route = readFileSync(new URL("../src/lib/server/translation-handler.ts", import.meta.url), "utf8");
const middleware = readFileSync(new URL("../src/proxy.ts", import.meta.url), "utf8");
const client = readFileSync(new URL("../src/components/translation/SiteTranslator.tsx", import.meta.url), "utf8");

function gate(store: Map<string, TranslateBucket>, now: number, patch: Partial<{
  method: string;
  contentType: string | null;
  contentLength: string | null;
  userAgent: string | null;
  ip: string;
}> = {}) {
  return gateTranslateRequest({
    method: "POST",
    contentType: "application/json",
    contentLength: "128",
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
    ip: "203.0.113.10",
    ...patch,
  }, store, now);
}

test("universe names stay inside a sentence and only the rest is billable", () => {
  const text = "Scope — Décryptages, récits et analyses";
  const plan = planTranslation(text);
  assert.deepEqual(plan.billable, ["— Décryptages, récits et analyses"]);
  assert.equal(billableChars([text]), plan.billable[0].length);
  assert.equal(
    stitchTranslations([text], ["— Briefings, stories and analysis"])[0],
    "Scope — Briefings, stories and analysis",
  );
  assert.deepEqual(planTranslation("Notes et Scope").billable, ["et"]);
  assert.deepEqual(stitchTranslations(["Notes et Scope"], ["and"]), ["Notes and Scope"]);
  assert.deepEqual(stitchTranslations(["Lights", "Light reste"], ["stays"]), ["Lights", "Light stays"]);
});

test("ordinary identical words and work-in-progress stay translatable", () => {
  for (const text of ["scope", "notes de bas de page", "work in the garden", "Telescope", "Work in progress", "photo.png", "file.js"]) {
    assert.deepEqual(planTranslation(text).billable, [text], text);
  }
  const phrase = "Work in progress sur Scope";
  const plan = planTranslation(phrase);
  assert.ok(plan.billable.some((part) => part.includes("Work in progress")));
  assert.equal(plan.billable.some((part) => part.includes("Scope")), false);
  assert.equal(stitchTranslations([phrase], plan.billable.map(() => "Work in progress on"))[0], "Work in progress on Scope");
});

test("the author name, the handle and domains are not sent to the translator", () => {
  for (const text of ["Patrick Roziel", "Patrick ROZIEL", "Roziel", "patrickroziel.com", "patrick.roziel@me.com", "https://patrickroziel.com/air"]) {
    assert.deepEqual(planTranslation(text).billable, [], text);
    assert.equal(hasTranslatableProse(text), false, text);
  }
  const sentence = "Patrick Roziel publie sur patrickroziel.com, dans Scope.";
  const plan = planTranslation(sentence);
  assert.equal(plan.billable.some((part) => /Roziel|Scope|patrickroziel/.test(part)), false);
  assert.ok(plan.billable.join(" ").includes("publie"));
  assert.equal(hasTranslatableProse("Scope"), false);
  assert.equal(hasTranslatableProse("Bonjour"), true);
});

test("a partial Maghrebi cache is incomplete only when French prose remains", () => {
  assert.equal(dialectCoverageComplete(["Notes", "Bonjour"], ["Notes", "Bonjour"]), false);
  assert.equal(dialectCoverageComplete(["Notes", "Scope"], ["Notes", "Scope"]), true);
  assert.equal(dialectCoverageComplete(["Bonjour"], ["مرحبا"]), true);
});

test("a long chapter fits in the burst window and the next automated burst does not", () => {
  const store = new Map<string, TranslateBucket>();
  const now = 1_700_000_000_000;
  for (let i = 0; i < 36; i += 1) assert.equal(gate(store, now).action, "allow");
  for (let i = 36; i < 40; i += 1) assert.equal(gate(store, now).action, "allow");
  const denied = gate(store, now);
  assert.equal(denied.action, "reject");
  if (denied.action === "reject") {
    assert.equal(denied.status, 429);
    assert.equal(denied.budget, "rate");
    assert.ok((denied.retryAfter ?? 99) <= 10);
    assert.equal(denied.retryAfter != null && denied.retryAfter >= 1, true);
  }
  assert.equal(gate(store, now + 10_000).action, "allow");
  assert.equal(gate(new Map(), now, { ip: "198.51.100.8" }).action, "allow");
});

test("the sustained window stops a script without a storage counter", () => {
  const store = new Map<string, TranslateBucket>();
  const start = 1_700_000_100_000;
  for (let wave = 0; wave < 6; wave += 1) {
    for (let i = 0; i < 40; i += 1) {
      assert.equal(gate(store, start + wave * 10_000).action, "allow");
    }
  }
  const denied = gate(store, start + 60_000);
  assert.equal(denied.action, "reject");
  if (denied.action === "reject") {
    assert.equal(denied.status, 429);
    assert.equal(denied.budget, "rate");
    assert.ok((denied.retryAfter ?? 0) > 15);
  }
});

test("rejected requests never take a slot and never need R2", () => {
  const store = new Map<string, TranslateBucket>();
  const now = 50_000;
  assert.equal(gate(store, now, { method: "GET" }).action, "reject");
  assert.equal(gate(store, now, { userAgent: "" }).action, "reject");
  assert.equal(gate(store, now, { userAgent: "Mozilla HeadlessChrome" }).action, "reject");
  assert.equal(gate(store, now, { contentType: "text/plain" }).action, "reject");
  assert.equal(gate(store, now, { contentLength: "90000" }).action, "reject");
  assert.equal(store.size, 0);
  assert.equal(middleware.includes("json-blob"), false);
  assert.equal(middleware.includes("translate-budget"), false);
  assert.match(middleware, /gateTranslateRequest/);
  assert.match(middleware, /\/api\/translate/);
});

test("the route still fails closed and does not call Gemini", () => {
  assert.equal(route.includes("await callDialectGemini"), false);
  assert.equal(route.includes("preferLlm"), false);
  assert.match(route, /useLlm:\s*false/);
  assert.match(route, /dialect: "cache-only"/);
  assert.match(route, /texts: billable/);
  assert.match(route, /if \(!billable\.length\)/);
  const dialectAt = route.indexOf("if (isDialectTarget(target))");
  const capAt = route.indexOf("Date.now() < budgetCappedUntil");
  const reserveAt = route.indexOf("await reserveTranslationChars");
  const googleAt = route.lastIndexOf("await callTranslationApi");
  assert.ok(dialectAt > 0 && capAt > dialectAt && reserveAt > capAt && googleAt > reserveAt);
  const setAt = route.indexOf("inflightTranslations.set");
  const awaitAt = route.indexOf("const result = await outcome");
  assert.ok(setAt > 0 && awaitAt > setAt);
});

test("the visitor client retries a short rate limit and warns on a partial dialect", () => {
  const rateAt = client.indexOf('payload.budget === "rate"');
  const blockAt = client.indexOf("paidTranslationBlocked = true");
  assert.ok(rateAt > 0 && blockAt > rateAt);
  assert.match(client, /retryAfter <= 15 && attempt < 2/);
  assert.match(client, /Trop de textes d’un coup/);
  assert.match(client, /Traduction partielle : une partie du texte reste en français\. جزء من النص يبقى بالفرنسية\./);
  assert.match(client, /hasTranslatableProse/);
  assert.match(client, /target !== "ar-maghreb"/);
  assert.equal(client.includes("callDialectGemini"), false);
  assert.equal(client.includes('dir="rtl"'), false);
  assert.equal(client.includes("dir='rtl'"), false);
});
