import test from "node:test";
import assert from "node:assert/strict";
import { PIN_LIMIT, PinQuotaError, pinGroup, pinnedInGroup, replacePin, validatePinChanges } from "../src/lib/pinning";
import type { SocialPost } from "../src/lib/types";

const post = (id: string, category = "Essais", universe: "notes" | "air" = "notes", pinned = false, rubricId?: string): SocialPost =>
  ({ id, title: { fr: id }, date: "2026-12-15", description: "", order: 0, universe, category, rubricId, pinned } as SocialPost);

test("zero, one and two pins fit; a third requires a named replacement", () => {
  const first = post("one", "Essais", "notes", true);
  const second = post("two", "Essais", "notes", true);
  const third = post("three", "Essais", "notes", true);
  assert.equal(pinnedInGroup([], first).length, 0);
  assert.equal(pinnedInGroup([first], first).length, 1);
  assert.equal(pinnedInGroup([first, second], first).length, PIN_LIMIT);
  assert.throws(() => replacePin([first, second], third), PinQuotaError);
  const replaced = replacePin([first, second], third, "one");
  assert.deepEqual(replaced.map(x => x.pinned), [false, true]);
  assert.doesNotThrow(() => validatePinChanges([first, second], [...replaced, third]));
  assert.throws(() => replacePin([first, second], third, "missing"), PinQuotaError);
});

test("Notes and Scope quotas use independent editorial categories", () => {
  const essay = post("essay", "Essais", "notes", true);
  const book = post("book", "Livre", "notes", true);
  const scope = post("scope", "Parcours", "air", true, "experiences");
  assert.notEqual(pinGroup(essay), pinGroup(book));
  assert.notEqual(pinGroup(essay), pinGroup(scope));
  assert.doesNotThrow(() => validatePinChanges([essay], [essay, book, scope]));
  assert.notEqual(pinGroup(scope), pinGroup(post("power", "Parcours", "air", true, "power-influence")));
});

test("a pinned category move checks the destination, while unchanged legacy conflicts survive", () => {
  const existing = [post("a", "Livre", "notes", true), post("b", "Livre", "notes", true), post("c", "Essais", "notes", true)];
  assert.throws(() => validatePinChanges(existing, existing.map(x => x.id === "c" ? { ...x, category: "Livre" } : x)), PinQuotaError);
  assert.doesNotThrow(() => validatePinChanges(existing, existing.map(x => x.id === "c" ? { ...x, pinned: false } : x)));
  const over = [...existing, post("d", "Livre", "notes", true)];
  assert.doesNotThrow(() => validatePinChanges(over, over.map(x => x.id === "c" ? { ...x, title: { fr: "Edit" } } : x)));
});

test("All can show more than six unique pins before chronological non-pins", () => {
  const categories = ["Livre", "Musique", "Essais", "Réflexion humaine"];
  const all = categories.flatMap((category, i) => [post(`${i}-a`, category, "notes", true), post(`${i}-b`, category, "notes", true)]);
  const ordinary = post("ordinary", "Essais");
  assert.doesNotThrow(() => validatePinChanges([], all));
  const feed = [...all.filter(x => x.pinned), ...[...all, ordinary].filter(x => !x.pinned)];
  assert.equal(feed.length, 9);
  assert.equal(new Set(feed.map(x => x.id)).size, feed.length);
});
