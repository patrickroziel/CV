import { pathOf } from "../src/lib/server/editorial/model";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { editorialLinkPreview, linkCardHtml, placeLinkCards, prepareLinkCardInsertion } from "../src/lib/server/editorial/link-card";
import { validateRichText, versionOf } from "../src/lib/server/editorial/model";
import { EditorialService, type EditorialStore, type Versioned } from "../src/lib/server/editorial/service";
import type { SocialPost } from "../src/lib/types";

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

const historical = `<div data-rich-lh="1.25" class="rich-lh" style="line-height: 1.25"><p><span style="color: lab(96.163399 0.099331 -0.364041); font-size: 13px" data-rich-color="lab(96.163399 0.099331 -0.364041)">Et si la personne qui nous empêche le plus d'être nous-mêmes était aussi celle qui nous a appris à nous aimer ?</span></p><p><span style="font-size: var(--text-sm)">La traduction reste dans ce paragraphe, avec ses styles.</span></p><p>[[MEDIA:media_youjanet1]]</p></div>`;

test("historical editor colors and type sizes remain valid, and active markup does not", () => {
  validateRichText(historical);
  validateRichText(`<p style="font-size: 12px">Traduction</p><p style="color: #111111">Prologue</p>`);
  assert.throws(() => validateRichText(`<p style="color: lab(1); background: url(https://evil.example)">x</p>`), /HTML|Couleur/);
  assert.throws(() => validateRichText(`<span data-rich-color="javascript:alert(1)">x</span>`), /Couleur/);
  assert.throws(() => validateRichText(`<p style="font-size: var(--text-sm); behavior: url(https://evil.example)">x</p>`), /HTML/);
  assert.throws(() => validateRichText(`<script>alert(1)</script><p>Texte</p>`), /HTML/);
});

test("several cards are inserted after named paragraphs without rewriting the article", async () => {
  enable();
  const sourceId = "520bd6df-c102-4871-bbad-305608c391c2";
  const essayId = "74d207ec-f487-4c2d-bf27-cc198597a316";
  const scopeId = "dbc9fa01-54de-45bd-af73-61e483050ace";
  const bookId = "4d8afaca-a15f-4dd7-b5b8-61f4dcda3447";
  const source = {
    id: sourceId, universe: "notes", category: "Musique", title: "You - Janet Jackson",
    description: { fr: historical, en: "<p>Existing translation.</p>" },
    date: "2026-01-01", visible: true, tags: [], order: 1,
    inlineMedia: [{ id: "media_youjanet1", type: "youtube", url: "https://www.youtube.com/watch?v=p7AAGXetiXs" }],
    bookCoverUrl: "https://media.patrickroziel.com/you.jpg", coverSource: "cloudflare",
  } as unknown as SocialPost;
  const essay = { id: essayId, universe: "notes", category: "Essais", title: "Couper ce qui nous empêche de grandir", subtitle: "Comprendre les relations humaines en taillant des arbres", description: "<p>Corps.</p>", visible: true, bookCoverUrl: "https://media.patrickroziel.com/trees.jpg", coverSource: "cloudflare" } as unknown as SocialPost;
  const scope = { id: scopeId, universe: "air", category: "Parcours", title: "Les deux années invisibles", subtitle: "La France, pays de la désillusion !", articleSubtitle: "Chercher du travail quand on n’arrive déjà plus à tenir debout.", episode: "5", description: "<p>Corps.</p>", visible: true, bookCoverUrl: "https://patrickroziel.com/api/editorial/assets/b08d1844-9211-4371-ac86-645f0efef001/cover.png", coverSource: "cloudflare" } as unknown as SocialPost;
  const book = { id: bookId, universe: "notes", category: "Livre", title: "Prologue", subtitle: "Qu’est-ce qui fait de nous ce que nous sommes ?", description: "<p>Quelques mois après mon arrivée en Australie, au deuxième trimestre 2015, je faisais du woofing.</p>", visible: true, bookCoverUrl: "https://media.patrickroziel.com/book.jpg", coverSource: "cloudflare" } as unknown as SocialPost;
  const records = new Map<string, Versioned<unknown>>();
  let seq = 0;
  const store: EditorialStore = {
    async read(key) { return structuredClone(records.get(key) ?? null) as Versioned<never> | null; },
    async write(key, value, etag) {
      if ((records.get(key)?.etag ?? null) !== etag) throw new Error("CAS conflict");
      records.set(key, { value: structuredClone(value), etag: String(++seq) });
    },
  };
  await store.write("portfolio", { revision: 4, writeSeq: 1, savedAt: 1, data: { socialPosts: [source, essay, scope, book] } }, null);
  const service = new EditorialService(store);
  const editor = { ...owner, scopes: ["editorial:read", "editorial:write", "editorial:publish", "editorial:media"] };
  const anchors = [
    "Et si la personne qui nous empêche le plus d'être nous-mêmes était aussi celle qui nous a appris à nous aimer ?",
    "La traduction reste dans ce paragraphe, avec ses styles.",
  ];
  const plan = await prepareLinkCardInsertion(editor, {
    id: sourceId,
    expectedVersion: versionOf(source),
    urls: [`https://patrickroziel.com/notes/${essayId}`, `https://patrickroziel.com/air/${scopeId}`],
    afterParagraph: anchors.join("\n---\n"),
  }, service);
  assert.equal(plan.mediaPreserved, true);
  const prepared = records.get(`editorial-plan-${plan.planId}`)?.value as { after: SocialPost; contentSha256: string };
  const next = (prepared.after.description as { fr: string; en: string }).fr;
  assert.equal((prepared.after.description as { en: string }).en, "<p>Existing translation.</p>");
  assert.ok(next.includes("lab(96.163399 0.099331 -0.364041)"));
  assert.ok(next.includes("var(--text-sm)"));
  assert.ok(next.includes("[[MEDIA:media_youjanet1]]"));
  assert.ok(next.includes("rich-link-card-category\">Essais"));
  assert.ok(next.includes("rich-link-card-host\">Notes"));
  assert.ok(next.includes("Comprendre les relations humaines en taillant des arbres"));
  assert.ok(next.includes("rich-link-card-host\">Scope"));
  assert.ok(next.includes("rich-link-card-category\">Parcours"));
  assert.ok(next.includes("Lire l’épisode"));
  assert.ok(next.includes("https://patrickroziel.com/api/editorial/assets/b08d1844-9211-4371-ac86-645f0efef001/cover.png"));
  assert.ok(next.indexOf(anchors[0]!) < next.indexOf(pathOf(essay)));
  assert.ok(next.indexOf(anchors[1]!) < next.indexOf(pathOf(scope)));
  assert.ok(next.indexOf(pathOf(essay)) < next.indexOf(anchors[1]!));
  validateRichText(next);
  await assert.rejects(prepareLinkCardInsertion(editor, { id: sourceId, expectedVersion: versionOf(source), urls: [`https://patrickroziel.com/notes/${bookId}`], afterParagraph: "Ce paragraphe n’existe pas dans l’article." }, service), /introuvable/);
  await assert.rejects(prepareLinkCardInsertion(editor, { id: sourceId, expectedVersion: versionOf(source), urls: [`https://patrickroziel.com/notes/${sourceId}`], afterParagraph: anchors[1]! }, service), /elle-même/);
  await service.commit(editor, { planId: String(plan.planId), contentSha256: String(plan.contentSha256), requestId: randomUUID() });
  const published = (await service.current()).value.data.socialPosts[0]!;
  assert.equal((published.description as { fr: string; en: string }).fr, next);
  assert.equal((published.description as { en: string }).en, "<p>Existing translation.</p>");
  await assert.rejects(prepareLinkCardInsertion(editor, { id: sourceId, expectedVersion: versionOf(published), urls: [`https://patrickroziel.com/notes/${essayId}`], afterParagraph: anchors[0]! }, service), /déjà référencée/);
  const hidden = { ...essay, id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", visible: false } as SocialPost;
  const hiddenStore = new Map(records);
  void hiddenStore;
  await assert.rejects(editorialLinkPreview(owner, { url: "https://patrickroziel.com/notes/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }, { readPost: async () => hidden }), /non disponible/);
  const bookCard = await editorialLinkPreview(owner, { url: `https://patrickroziel.com/notes/${bookId}` }, { readPost: async () => book });
  assert.match(bookCard.html, /rich-link-card-host">Livre/);
  assert.match(bookCard.html, /rich-link-card-category">Livre/);
  assert.equal(bookCard.title, "Prologue");
  assert.match(bookCard.html, /Qu’est-ce qui fait de nous ce que nous sommes/);
  const again = placeLinkCards(next, [anchors[1]!], [{ url: bookCard.url, html: bookCard.html }]);
  assert.ok(again.includes("Livre"));
  assert.throws(() => placeLinkCards(again, [anchors[1]!], [{ url: bookCard.url, html: bookCard.html }]), /déjà/);
  assert.equal((await service.current()).value.revision, 5);
});
