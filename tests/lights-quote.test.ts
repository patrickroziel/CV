import { test } from "node:test";
import assert from "node:assert/strict";
import { applyLightQuote, normalizeLightNotes } from "../src/lib/lights";
import { normalizeFeaturedEmbed } from "../src/lib/featured-embed";
import { normalizeInlinePostMedia } from "../src/lib/post-inline-media";
import type { LightNote } from "../src/lib/types";

const older: LightNote = { id: "old", kind: "quote", text: "Une phrase ancienne.", url: null, date: "2024-01-02", visible: true };
const image: LightNote = { id: "img", kind: "image", text: "", url: "https://media.patrickroziel.com/a.jpg", date: "2024-01-03", visible: true };

test("old citations stay readable and new fields are optional", () => {
  const notes = normalizeLightNotes([older, image, { id: "fresh", kind: "quote", text: "Nouvelle.", author: "Ada", source: "Revue, 2026", sourceUrl: "https://example.com/article", url: null, date: "2026-02-02", visible: true }]);
  assert.equal(notes[0]?.text, "Une phrase ancienne.");
  assert.equal(notes[0]?.author, undefined);
  assert.equal(notes[1]?.kind, "image");
  assert.equal(notes[1]?.source, undefined);
  assert.equal(notes[2]?.author, "Ada");
  assert.equal(notes[2]?.source, "Revue, 2026");
  assert.equal(notes[2]?.sourceUrl, "https://example.com/article");
});

test("a citation update leaves every other Lights post untouched", () => {
  const next = applyLightQuote([older, image], { operation: "update", id: "old", quote: "Texte revu", author: "Nom", source: "", sourceUrl: "", visible: true }, new Date("2026-03-03T12:00:00Z"));
  assert.equal(next[1], image);
  assert.equal(next[0]?.text, "Texte revu");
  assert.equal(next[0]?.author, "Nom");
  assert.equal(next[0]?.source, undefined);
  assert.equal(next[0]?.date, "2024-01-02");
  assert.throws(() => applyLightQuote([image], { operation: "update", id: "img", quote: "Non", author: "", source: "", sourceUrl: "", visible: true }), /not_a_quote/);
  assert.throws(() => applyLightQuote([older], { operation: "create", id: "new", quote: "Une phrase ancienne.", author: "", source: "", sourceUrl: "", visible: true }), /duplicate:old/);
  assert.throws(() => applyLightQuote([older], { operation: "create", id: "new", quote: "Oui", author: "", source: "Livre", sourceUrl: "http://insecure.example", visible: true }), /source_url/);
});

test("a hosted video keeps its poster and an old citation stays intact", () => {
  const video = "https://media.patrickroziel.com/patrick-roziel/media/clip.mov";
  const poster = "https://media.patrickroziel.com/patrick-roziel/media/posters/clip.jpg";
  const notes = normalizeLightNotes([{ id: "vid", kind: "video", text: "Red Table Talk", url: video, posterUrl: poster, date: "2026-11-25", visible: true }, older]);
  assert.equal(notes[0]?.posterUrl, poster);
  assert.equal(notes[0]?.thumb, poster);
  assert.equal(notes[1]?.text, older.text);
  const inline = normalizeInlinePostMedia([{ id: "alicia-lights-rtt", type: "video", url: video, posterUrl: poster }]);
  assert.equal(inline[0]?.type, "video");
  assert.equal(inline[0] && "posterUrl" in inline[0] ? inline[0].posterUrl : "", poster);
  assert.equal(normalizeFeaturedEmbed({ type: "video", url: video, posterUrl: poster })?.posterUrl, poster);
});

test("native video survives normalization and selects the requested caption for the embedded player", async () => {
  const { collectLightCards } = await import("../src/lib/lights");
  const { getL } = await import("../src/lib/i18n-content");
  const notes = normalizeLightNotes([{id:"video", kind:"video", url:"https://youtu.be/yuvjde4LCZE", text:"En Crète", textEn:"In Crete"}, older]);
  for (const lang of ["fr", "en"] as const) {
    const cards = collectLightCards({notes, posts:[], projects:[], titleOf: v => getL(v, lang)});
    assert.equal(cards.find(n => n.id === "video")?.text, lang === "en" ? "In Crete" : "En Crète");
    assert.match(cards.find(n => n.id === "video")?.embed ?? "", /\/embed\/yuvjde4LCZE/);
    assert.equal(cards.find(n => n.id === older.id)?.text, older.text);
  }
});
