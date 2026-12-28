import { test } from "node:test";
import { publicRichText } from "../src/lib/public-rich-text";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveLinkPreview } from "../src/lib/server/link-preview";
import { internalPublicationRef, legacyInternalPublicationPost, previewFromPublication, publicationSourceLabel } from "../src/lib/internal-publication";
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
  assert.equal(result.preview.url, "https://patrickroziel.com/scope/abcdefgh");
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

test("legacy publication text cards are recognized only when their public metadata and read link match", () => {
  const body = '<p>La vertu sur ordonnance</p><p>Scope — Série visible — Épisode 4</p><p>Une description courte.</p><p><a href="/air/abcdefgh">Lire l’épisode 4</a></p>';
  const matching = { ...air, subtitle: "Série visible", articleSubtitle: "Une description courte.", coverSource: null, bookCoverUrl: null } as unknown as SocialPost;
  assert.equal(legacyInternalPublicationPost("", body, [matching]), matching);
  assert.equal(previewFromPublication(matching).image, "", "an inline image must not be invented as a cover");
  assert.equal(legacyInternalPublicationPost("", body, [{ ...matching, visible: false }]), null);
  assert.equal(legacyInternalPublicationPost("", body, [{ ...matching, contentHidden: true }]), null);
});

test("legacy Scope cards match public metadata in the active English locale", () => {
  const targetTitleEn = "I wanted to go back to work, but I ended up not living anymore";
  const targetSubtitleEn = "My experience with psychiatric prescriptions, their side effects, and the difficulties in making my warnings heard.";
  const translated = {
    ...air,
    id: "147fbf0c-69d4-431c-bec9-9e72657eff86",
    title: { fr: "Je voulais retravailler, j’ai fini par ne plus vivre", en: targetTitleEn },
    subtitle: { fr: "La France, pays de la désillusion !", en: "France, a land of disillusionment!" },
    articleSubtitle: {
      fr: "En cherchant à retrouver ma place dans le monde du travail, j’ai progressivement perdu celle que j’occupais dans ma propre vie.",
      en: targetSubtitleEn,
    },
    description: { fr: "Résumé français", en: targetSubtitleEn },
    episode: "4",
    visible: true,
    coverSource: null,
    bookCoverUrl: null,
  } as unknown as SocialPost;
  const body = '<p>Scope — France, a land of disillusionment! — Episode 4</p><p>My experience with psychiatric prescriptions, their side effects, and the difficulties in making my warnings heard.</p><p><a href="/air/147fbf0c-69d4-431c-bec9-9e72657eff86">Read episode 4</a></p>';
  assert.equal(legacyInternalPublicationPost(targetTitleEn, body, [translated], "en"), translated);
  assert.equal(previewFromPublication(translated, "en").title, targetTitleEn);
  assert.equal(previewFromPublication(translated, "en").description, targetSubtitleEn);
  assert.equal(previewFromPublication(translated, "en").image, "");
});

test("legacy Scope cards also match when the active language is translated at render time", () => {
  const translated = {
    ...air,
    id: "147fbf0c-69d4-431c-bec9-9e72657eff86",
    title: "Je voulais retravailler, j’ai fini par ne plus vivre",
    subtitle: "La France, pays de la désillusion !",
    articleSubtitle: "En cherchant à retrouver ma place dans le monde du travail, j’ai progressivement perdu celle que j’occupais dans ma propre vie.",
    description: "Résumé français",
    episode: "4",
    visible: true,
    coverSource: null,
    bookCoverUrl: null,
  } as unknown as SocialPost;
  const translations: Record<string, string> = {
    [translated.title as string]: "I wanted to go back to work, but I ended up not living anymore",
    [translated.subtitle as string]: "France, a land of disillusionment!",
    [translated.articleSubtitle as string]: "My experience with psychiatric prescriptions, their side effects, and the difficulties in making my warnings heard.",
  };
  const translate = (value: string | Record<string, string> | null | undefined) => {
    const text = typeof value === "string" ? value : value?.fr ?? "";
    return translations[text] ?? text;
  };
  const body = '<p>Scope — France, a land of disillusionment! — Episode 4</p><p>My experience with psychiatric prescriptions, their side effects, and the difficulties in making my warnings heard.</p><p><a href="/air/147fbf0c-69d4-431c-bec9-9e72657eff86">Read episode 4</a></p>';
  const titleEn = translations[translated.title as string];
  assert.equal(legacyInternalPublicationPost(titleEn, body, [translated], "en", translate), translated);
  assert.equal(previewFromPublication(translated, "en", translate).title, titleEn);
  assert.equal(previewFromPublication(translated, "en", translate).description, translations[translated.articleSubtitle as string]);
});

test("the three published Lily Allen references become cards from real public metadata", () => {
  const references = [
    {
      id: "147fbf0c-69d4-431c-bec9-9e72657eff86",
      universe: "air",
      title: "Je voulais retravailler, j’ai fini par ne plus vivre",
      subtitle: "La France, pays de la désillusion !",
      articleSubtitle: "En cherchant à retrouver ma place dans le monde du travail, j’ai progressivement perdu celle que j’occupais dans ma propre vie.",
      description: "<p>Corps intégral de l’épisode, distinct du résumé écrit dans la référence.</p>",
      episode: "4", category: "Parcours", visible: true,
      bookCoverUrl: "https://patrickroziel.com/api/editorial/assets/real-scope-cover.png", coverSource: "cloudflare",
      body: '<p>Scope — La France, pays de la désillusion ! — Épisode 4</p><p>Mon expérience des prescriptions psychiatriques, de leurs effets indésirables et des difficultés à faire entendre mes alertes.</p><p><a href="https://patrickroziel.com/air/147fbf0c-69d4-431c-bec9-9e72657eff86">Lire l’épisode 4</a></p>',
    },
    {
      id: "a72662ce-bb0e-4e8d-a5a7-e38b3f84dd72",
      universe: "notes", title: "Six semaines sans avoir peur",
      subtitle: "Quand l’épuisement psychologique finit par relativiser jusqu’à sa propre santé.",
      category: "Réflexion humaine", visible: true,
      bookCoverUrl: "https://patrickroziel.com/api/editorial/assets/real-notes-cover.png", coverSource: "cloudflare",
      body: '<p>Réflexion humaine — Quand l’épuisement psychologique finit par relativiser jusqu’à sa propre santé.</p><p><a href="https://patrickroziel.com/notes/a72662ce-bb0e-4e8d-a5a7-e38b3f84dd72">Lire l’article</a></p>',
    },
    {
      id: "bc9127c0-6e8f-42b9-a45d-b14a7c3c0e18",
      universe: "notes", title: "Tu ne bois pas ? Tu es malade ?",
      subtitle: "Quand la convivialité devient une obligation et la prudence un défaut de sociabilité.",
      category: "Réflexion humaine", visible: true,
      bookCoverUrl: "https://patrickroziel.com/api/editorial/assets/real-notes-cover-2.png", coverSource: "cloudflare",
      body: '<p>Réflexion humaine — Quand la convivialité devient une obligation et la prudence un défaut de sociabilité.</p><p><a href="https://patrickroziel.com/notes/bc9127c0-6e8f-42b9-a45d-b14a7c3c0e18">Lire l’article</a></p>',
    },
  ].map(({ body: _body, ...post }) => ({ ...post, description: "description" in post ? post.description : post.subtitle } as unknown as SocialPost));
  const bodies = [
    '<p>Scope — La France, pays de la désillusion ! — Épisode 4</p><p>Mon expérience des prescriptions psychiatriques, de leurs effets indésirables et des difficultés à faire entendre mes alertes.</p><p><a href="https://patrickroziel.com/air/147fbf0c-69d4-431c-bec9-9e72657eff86">Lire l’épisode 4</a></p>',
    '<p>Réflexion humaine — Quand l’épuisement psychologique finit par relativiser jusqu’à sa propre santé.</p><p><a href="https://patrickroziel.com/notes/a72662ce-bb0e-4e8d-a5a7-e38b3f84dd72">Lire l’article</a></p>',
    '<p>Réflexion humaine — Quand la convivialité devient une obligation et la prudence un défaut de sociabilité.</p><p><a href="https://patrickroziel.com/notes/bc9127c0-6e8f-42b9-a45d-b14a7c3c0e18">Lire l’article</a></p>',
  ];
  references.forEach((post, index) => {
    assert.equal(legacyInternalPublicationPost(post.title as string, bodies[index]!, [post]), post);
    assert.match(previewFromPublication(post).image, /^https:\/\/patrickroziel\.com\/api\/editorial\/assets\/real-/);
  });
  const scope = references[0]!;
  const body = bodies[0]!;
  const title = scope.title as string;
  for (const other of [
    body.replace("Épisode 4", "Épisode 5"),
    body.replace("Lire l’épisode 4", "Lire l’épisode 5"),
    body.replace("La France, pays de la désillusion !", "Autre série"),
    body.replace("<p>Mon expérience", "<p>« Mon expérience"),
    body.replace("<p>Mon expérience", "<p><em>Mon expérience").replace("mes alertes.</p>", "mes alertes.</em></p>"),
  ]) {
    assert.equal(legacyInternalPublicationPost(title, other, [scope]), null);
  }
  assert.equal(legacyInternalPublicationPost("Une citation", body, [scope]), null);
  assert.equal(legacyInternalPublicationPost(title, body, [{ ...scope, visible: false }]), null);
});

test("ordinary prose with an internal link and links to private or unrelated targets are left alone", () => {
  const prose = '<p>Je cite un article intéressant : <a href="/air/abcdefgh">lire ici</a>, avant de poursuivre mon analyse.</p>';
  assert.equal(legacyInternalPublicationPost("", prose, [air]), null);
  assert.equal(legacyInternalPublicationPost("", '<p>Article</p><p><a href="/air/inconnu">Lire l’épisode 4</a></p>', [air]), null);
  assert.equal(internalPublicationRef("//example.com/notes/abcdefgh"), null);
});

test("text blocks no longer carry the scroll instruction or the line icon", () => {
  const source = readFileSync(new URL("../src/components/medias/ScrollableTextMedia.tsx", import.meta.url), "utf8");
  assert.equal(source.includes("Faire défiler"), false);
  assert.equal(source.includes("AlignLeft"), false);
  assert.equal(source.includes("ArrowDown"), false);
  assert.match(source, /is-capped/);
});

const coolEssay = {
  id: "74d207ec-f487-4c2d-bf27-cc198597a316",
  universe: "notes",
  title: "Couper ce qui nous empêche de grandir",
  subtitle: "Comprendre les relations humaines en taillant des arbres",
  description: "<p>En 2015, pendant un après-midi passé au jardin, une taille trop tardive a éclairé autre chose.</p>",
  category: "Essais",
  visible: true,
  bookCoverUrl: "https://media.patrickroziel.com/cover-arbres.jpg",
  coverSource: "cloudflare",
} as unknown as SocialPost;

test("Cool People frames and the other historical reference shapes become the public card", () => {
  const trees = '<p><a href="https://patrickroziel.com/notes/74d207ec-f487-4c2d-bf27-cc198597a316">Essais — Comprendre les relations humaines en taillant des arbres</a></p>';
  const scope = '<p><a href="https://patrickroziel.com/air/dbc9fa01-54de-45bd-af73-61e483050ace">Scope — La France, pays de la désillusion !</a></p>';
  const beata = '<p><a href="https://patrickroziel.com/notes/4a21bc19-98de-4bd0-8d75-41d7a29e8c60">Réflexion humaine — Il faut parfois des années pour mesurer la générosité d’un geste.</a></p>';
  const scopePost = {
    ...air,
    id: "dbc9fa01-54de-45bd-af73-61e483050ace",
    title: "Les deux années invisibles",
    subtitle: "La France, pays de la désillusion !",
    category: "Parcours",
    episode: "5",
  } as unknown as SocialPost;
  const beataPost = {
    ...coolEssay,
    id: "4a21bc19-98de-4bd0-8d75-41d7a29e8c60",
    title: "Beata, la tendresse d’un Terminator",
    subtitle: "Il faut parfois des années pour mesurer la générosité d’un geste.",
    category: "Réflexion humaine",
    bookCoverUrl: "",
    coverSource: "wip",
  } as unknown as SocialPost;
  assert.equal(legacyInternalPublicationPost("Couper ce qui nous empêche de grandir", trees, [coolEssay]), coolEssay);
  assert.equal(legacyInternalPublicationPost("Les deux années invisibles", scope, [scopePost]), scopePost);
  assert.equal(legacyInternalPublicationPost("Beata, la tendresse d’un Terminator", beata, [beataPost]), beataPost);
  assert.equal(previewFromPublication(coolEssay).title, "Couper ce qui nous empêche de grandir");
  assert.equal(previewFromPublication(coolEssay).description, "Comprendre les relations humaines en taillant des arbres");
  assert.equal(previewFromPublication(beataPost).image, "", "a missing cover stays empty");

  const id = "74d207ec-f487-4c2d-bf27-cc198597a316";
  assert.equal(legacyInternalPublicationPost("", `<p><a href="/notes/${id}">Couper ce qui nous empêche de grandir</a></p>`, [coolEssay]), coolEssay);
  assert.equal(legacyInternalPublicationPost("", `<p><a href="/notes/${id}">Comprendre les relations humaines en taillant des arbres</a></p>`, [coolEssay]), coolEssay);
  assert.equal(legacyInternalPublicationPost("", `<p><a href="/notes/${id}">En 2015, pendant un après-midi passé au jardin, une taille trop tardive a éclairé autre chose.</a></p>`, [coolEssay]), coolEssay);
  assert.equal(legacyInternalPublicationPost("Couper ce qui nous empêche de grandir", `<p>Essais — Comprendre les relations humaines en taillant des arbres</p><p><a href="/notes/${id}">L’ancien intitulé de la note</a></p>`, [coolEssay]), coolEssay);
  assert.equal(legacyInternalPublicationPost("L’ancien intitulé de la note", `<p>Essais</p><p><a href="/notes/${id}">L’ancien intitulé de la note</a></p>`, [coolEssay]), coolEssay);
  assert.equal(legacyInternalPublicationPost("", `<p><a href="/notes/${id}">L’ancien intitulé de la note</a></p>`, [coolEssay]), coolEssay);
  assert.equal(previewFromPublication(coolEssay).title, "Couper ce qui nous empêche de grandir", "the card keeps the current public title");
});

test("compact recognition still refuses prose, quotes, essays, external notes and hidden posts", () => {
  const id = "74d207ec-f487-4c2d-bf27-cc198597a316";
  const href = `/notes/${id}`;
  assert.equal(legacyInternalPublicationPost("Couper ce qui nous empêche de grandir", `<p>J’explique ici pourquoi cette idée compte encore aujourd’hui pour le lecteur.</p><p><a href="${href}">Couper ce qui nous empêche de grandir</a></p>`, [coolEssay]), null);
  assert.equal(legacyInternalPublicationPost("", `<p>« Ceci est une citation, pas une référence. » <a href="${href}">${coolEssay.title}</a></p>`, [coolEssay]), null);
  assert.equal(legacyInternalPublicationPost("", `<p><a href="${href}">« ${coolEssay.title} »</a></p>`, [coolEssay]), null);
  assert.equal(legacyInternalPublicationPost("", `<p>${"Une phrase rédigée, conservée comme bloc de texte. ".repeat(12)}</p><p><a href="${href}">${coolEssay.title}</a></p>`, [coolEssay]), null);
  assert.equal(legacyInternalPublicationPost("", `<p><a href="${href}">premier</a> <a href="${href}">second</a></p>`, [coolEssay]), null);
  assert.equal(legacyInternalPublicationPost("", `<p><a href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035640828">Source : Légifrance</a></p>`, [coolEssay]), null);
  assert.equal(legacyInternalPublicationPost("Couper ce qui nous empêche de grandir", `<p><a href="${href}">Essais — Comprendre les relations humaines en taillant des arbres</a></p>`, [{ ...coolEssay, visible: false }]), null);
  assert.equal(legacyInternalPublicationPost("Couper ce qui nous empêche de grandir", `<p><a href="${href}">Essais — Comprendre les relations humaines en taillant des arbres</a></p>`, [{ ...coolEssay, contentHidden: true }]), null);
});


test("compact cards use a genuine localized subtitle, never a body excerpt", () => {
  const post = { ...air, articleSubtitle: { fr: "Sous-titre", en: "Subtitle" }, subtitle: "", description: "<p>Body excerpt.</p>" } as unknown as SocialPost;
  assert.equal(previewFromPublication(post, "en").subtitle, "Subtitle");
  const withoutSubtitle = previewFromPublication({ ...post, articleSubtitle: "", subtitle: "" }, "en");
  assert.equal(withoutSubtitle.subtitle, "");
  assert.ok(withoutSubtitle.description, "external previews retain their excerpt fallback");
});


test("stored internal rich cards are compact before hydration, without changing external cards", () => {
  const saved = '<blockquote class="rich-link-card"><a href="/notes/abcdefgh" target="_blank"><span class="rich-link-card-copy"><span class="rich-link-card-host">Notes · Réflexions humaines</span><span class="rich-link-card-title">Old title</span><span class="rich-link-card-desc">Old excerpt</span><span class="rich-link-card-action">Lire la publication</span></span></a></blockquote>';
  const external = saved.replace("/notes/abcdefgh", "https://example.com");
  const resolver = (href: string) => href.startsWith("/notes/") ? { title: "Current title", subtitle: "Current subtitle", image: "" } : undefined;
  const html = publicRichText(saved, resolver);
  assert.match(html, /rich-link-card--internal/);
  assert.match(html, /Current title/);
  assert.match(html, /Current subtitle/);
  assert.doesNotMatch(html, /Réflexions humaines|Old excerpt|rich-link-card-action|target=/);
  assert.equal(publicRichText(external, resolver), publicRichText(external));
  assert.equal(publicRichText(saved, () => null), "");
});


test("autonomous references become compact cards, but prose, footnotes and headings do not", () => {
  const resolve = (href: string) => href.startsWith("/air/") ? {title:"Current title",subtitle:"Current subtitle",image:""} : undefined;
  const standalone = '<p><em>Related reading: <a href="/air/abcdefgh">Old title — Episode 8 (including the swimming pool dispute)</a>.</em></p>';
  const html = publicRichText(standalone,resolve);
  assert.match(html,/rich-link-card--internal/);
  assert.match(html,/Current title/);
  assert.match(html,/Current subtitle/);
  assert.match(html,/including the swimming pool dispute/);
  assert.doesNotMatch(html,/Related reading:|Old title/);
  assert.match(publicRichText('<p>À lire aussi : <a href="/air/abcdefgh">Titre</a>.</p>',resolve),/rich-link-card--internal/);
  assert.match(publicRichText('<a href="/air/abcdefgh">Titre</a>',resolve),/rich-link-card--internal/);
  const external = publicRichText('<p><a href="https://example.com/report">Official report</a></p>',resolve);
  assert.match(external,/rich-link-card--standalone/);
  assert.match(external,/Official report/);
  assert.match(external,/example\.com/);
  for (const prose of ['<p>Read the <a href="/air/abcdefgh">report</a> for further details.</p>','<p>See <a href="/air/abcdefgh">this report</a> and <a href="/air/other">another one</a>.</p>','<p><a href="#section">Section</a></p>','<h2><a href="/air/abcdefgh">Heading</a></h2>','<p><a href="mailto:test@example.com">Contact</a></p>']) {
    assert.equal(publicRichText(prose,resolve),publicRichText(prose));
  }
  assert.equal(publicRichText(standalone,()=>null),"");
});
