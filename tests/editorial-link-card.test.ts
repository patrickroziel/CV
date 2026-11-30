import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { editorialLinkPreview, linkCardHtml } from "../src/lib/server/editorial/link-card";
import { validateRichText } from "../src/lib/server/editorial/model";

const owner = { subject: "307225840" as const, clientId: "test", scopes: ["editorial:read", "editorial:media"] };
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
function enable() {
  process.env.EDITORIAL_MCP_ENABLED = "true";
  process.env.EDITORIAL_CRYPTO_KEY ||= randomBytes(32).toString("base64");
  if (process.env.VERCEL_ENV === "preview" && !/^patrick-roziel\/sandbox\//.test(process.env.R2_STORE_PREFIX ?? "")) process.env.R2_STORE_PREFIX = "patrick-roziel/sandbox/link-card";
}
test("link preview builds a back-office card, stores its image, and omits a failed image", async () => {
  enable();
  let fetches: string[] = [];
  const io = {
    lookup: async (host: string) => [{ address: host.startsWith("rebind") ? "127.0.0.1" : "203.0.113.8" }],
    fetch: async (input: RequestInfo | URL) => {
      const href = String(input);
      fetches.push(href);
      if (href.includes("rebind")) return new Response("no");
      if (href.includes("/redirect")) return new Response(null, { status: 302, headers: { location: "https://rebind.example/secret" } });
      if (href.includes("/broken-image")) return new Response("<html><head><meta property=\"og:title\" content=\"Sans image\"><meta property=\"og:image\" content=\"https://cdn.example/not-image\"></head></html>", { headers: { "content-type": "text/html" } });
      if (href.endsWith("/not-image")) return new Response("<html></html>", { headers: { "content-type": "image/png" } });
      if (href.includes("cdn.example")) return new Response(png, { headers: { "content-type": "image/png" } });
      return new Response("<html><head><meta property=\"og:title\" content=\"Infographie\"><meta property=\"og:description\" content=\"Lecture & contexte\"><meta property=\"og:image\" content=\"https://cdn.example/preview.png\"></head></html>", { headers: { "content-type": "text/html" } });
    },
    publish: async () => "https://media.patrickroziel.com/patrick-roziel/social/editorial/preview.png",
  };
  const card = await editorialLinkPreview(owner, { url: "https://news.example/article" }, io);
  assert.equal(card.host, "news.example");
  assert.equal(card.title, "Infographie");
  assert.equal(card.description, "Lecture & contexte");
  assert.equal(card.image, "https://media.patrickroziel.com/patrick-roziel/social/editorial/preview.png");
  assert.equal(card.imageDisplayed, true);
  assert.match(card.html, /class="rich-link-card"/);
  assert.match(card.html, /rich-link-card-title">Infographie/);
  assert.doesNotMatch(card.html, /cdn\.example/);
  validateRichText(`<p>Avant.</p>${card.html}<p>Après.</p>`);
  const plain = await editorialLinkPreview(owner, { url: "https://news.example/broken-image" }, io);
  assert.equal(plain.imageDisplayed, false);
  assert.doesNotMatch(plain.html, /<img/);
  validateRichText(plain.html);
  fetches = [];
  await assert.rejects(editorialLinkPreview(owner, { url: "https://news.example/redirect" }, io), /inaccessible/);
  assert.equal(fetches.some((href) => href.includes("rebind")), false);
  await assert.rejects(editorialLinkPreview(owner, { url: "http://news.example/article" }, io), /invalide/);
  await assert.rejects(editorialLinkPreview({ ...owner, scopes: ["editorial:read"] }, { url: "https://news.example/article" }, io), /editorial:media/);
});
test("ghost pages become internal cards and unsafe card markup is refused", async () => {
  enable();
  let fetches = 0;
  const ghost = await editorialLinkPreview(owner, { url: "https://patrickroziel.com/g/page-interne" }, {
    fetch: async () => { fetches += 1; return new Response("secret privé"); },
    readGhost: async () => ({ title: "Page interne", description: "Extrait public" }),
    publish: async () => { throw new Error("no image"); },
  });
  assert.equal(fetches, 0);
  assert.match(ghost.html, /ghost-link-card/);
  assert.equal(ghost.host, "Patrick Roziel");
  assert.doesNotMatch(ghost.html, /secret/);
  validateRichText(`${ghost.html}${ghost.html}`);
  await assert.rejects(editorialLinkPreview(owner, { url: "https://patrickroziel.com/g/cachee" }, { readGhost: async () => null }), /non publiée/);
  assert.throws(() => validateRichText(linkCardHtml({ url: "https://example.com/a", host: "example.com", title: "Titre" }).replace("<a ", "<a onclick=\"alert(1)\" ")));
  assert.throws(() => validateRichText(`<blockquote class="rich-link-card"><a href="javascript:alert(1)"><span class="rich-link-card-title">Titre</span></a></blockquote>`));
  assert.throws(() => validateRichText(`<img class="rich-link-card-img" src="javascript:alert(1)" alt="">`));
});
