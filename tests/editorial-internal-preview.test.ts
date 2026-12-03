import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveLinkPreview } from "../src/lib/server/link-preview";
import { internalPublicationRef, previewFromPublication, publicationSourceLabel } from "../src/lib/internal-publication";
import type { SocialPost } from "../src/lib/types";

const air = {
  id: "abcdefgh",
  universe: "air",
  title: "La vertu sur ordonnance",
  subtitle: "Série visible",
  description: "<p>Ce corps ne doit pas remplacer le sous-titre dans l’aperçu.</p>",
  visible: true,
  tags: [],
  date: "2026-01-01",
  bookCoverUrl: "https://media.patrickroziel.com/cover.jpg",
  coverSource: "cloudflare",
} as unknown as SocialPost;

test("an internal publication is read locally and is not fetched over the network", async () => {
  let fetches = 0;
  const result = await resolveLinkPreview("https://www.patrickroziel.com/air/abcdefgh", {
    fetch: async () => {
      fetches += 1;
      return new Response("secret");
    },
    readPost: async () => air,
  });
  assert.equal(fetches, 0);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.preview.host, "Scope");
  assert.equal(result.preview.title, "La vertu sur ordonnance");
  assert.equal(result.preview.description, "Série visible");
  assert.equal(result.preview.image, "https://media.patrickroziel.com/cover.jpg");
  assert.equal(result.preview.url, "https://patrickroziel.com/air/abcdefgh");
  assert.equal(result.preview.ghost, false);
});

test("a missing or private publication is not replaced by a remote fetch", async () => {
  let fetches = 0;
  const hidden = await resolveLinkPreview("https://patrickroziel.com/notes/abcdefgh", {
    fetch: async () => {
      fetches += 1;
      return new Response("<title>Brouillon</title>");
    },
    readPost: async () => null,
  });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.status, 422);
  const wrongUniverse = await resolveLinkPreview("https://patrickroziel.com/notes/abcdefgh", {
    fetch: async () => {
      fetches += 1;
      return new Response("no");
    },
    readPost: async () => air,
  });
  assert.equal(wrongUniverse.ok, false);
  assert.equal(fetches, 0);
});

test("source labels stay Notes, Scope or Livre and a teaser keeps its body private", () => {
  assert.equal(publicationSourceLabel({ universe: "notes", category: "Essais" }), "Notes");
  assert.equal(publicationSourceLabel({ universe: "air", category: "Droits" }), "Scope");
  assert.equal(publicationSourceLabel({ universe: "notes", category: "Livre" }), "Livre");
  assert.deepEqual(internalPublicationRef("/notes/abcdefgh"), { kind: "notes", id: "abcdefgh" });
  assert.equal(internalPublicationRef("https://example.com/notes/abcdefgh"), null);
  const teaser = previewFromPublication({ ...air, universe: "notes", contentHidden: true, description: "<p>Texte privé du brouillon.</p>", subtitle: "" });
  assert.equal(teaser.host, "Notes");
  assert.equal(teaser.description, "");
  assert.equal(teaser.teaser, true);
});

test("text blocks no longer carry the scroll instruction or the line icon", () => {
  const source = readFileSync(new URL("../src/components/medias/ScrollableTextMedia.tsx", import.meta.url), "utf8");
  assert.equal(source.includes("Faire défiler"), false);
  assert.equal(source.includes("AlignLeft"), false);
  assert.equal(source.includes("ArrowDown"), false);
  assert.match(source, /is-capped/);
});
