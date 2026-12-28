import test from "node:test";
import assert from "node:assert/strict";
import { buildPublicSearchIndex, rankSearch, normalizeSearch, plainText, applyCachedSearchTranslations } from "@/lib/search";
import type { PortfolioData, SocialPost } from "@/lib/types";

const post = (id: string, overrides: Partial<SocialPost> = {}) => ({ id, title: { fr: "L'éducation", en: "Education" }, description: { fr: "<h2>Réflexions</h2><p>Une école publique.</p>", en: "Public school." }, tags: ["pédagogie"], visible: true, ...overrides } as SocialPost);
const fixture = (posts: SocialPost[], overrides: Partial<PortfolioData> = {}) => ({ socialPosts: posts, experiences: [], projects: [], skills: [], education: [], lightNotes: [], ...overrides } as PortfolioData);

test("search is accent insensitive, supports compounds and ranks titles", () => {
  const data = fixture([post("a"), post("b", { title: "Autre", description: "education publique" })]);
  const index = buildPublicSearchIndex(data, "fr");
  assert.equal(rankSearch(index, "EDUCATION")[0].href, "/fr/notes/a");
  assert.equal(rankSearch(index, "ecoles publiques")[0].href, "/fr/notes/a");
  assert.equal(rankSearch(index, "education", "air").length, 0);
  assert.equal(normalizeSearch("ÉTÉ"), "ete");
});
test("drafts, concealed body, pending English, hidden markup and ghost content are not searchable", () => {
  const draft = post("draft", { title: "secretdraft", visible: false });
  const teaser = post("teaser", { title: "Teaser", description: "secretbody", tags: ["secrettag"], contentHidden: true });
  const pending = { ...post("pending", { title: { en: "Pending" }, description: { en: "secretpending" } }), editionState: "pending" as const };
  const hidden = post("hidden", { title: "Public", description: "<p>Public <span hidden>secretspan</span><span style='display:none'>secretstyle</span></p>" });
  const data = fixture([draft, teaser, pending, hidden], { ghostPages: [{ id: "ghost", title: "secretghost" }] as unknown as PortfolioData["ghostPages"] });
  for (const locale of ["fr", "en"]) {
    const index = buildPublicSearchIndex(data, locale);
    for (const query of ["secretdraft", "secretbody", "secrettag", "secretpending", "secretspan", "secretstyle", "secretghost"]) assert.equal(rankSearch(index, query).length, 0, query);
  }
  assert.equal(plainText("<p>visible</p><script>hidden</script>"), "visible");
});
test("publication changes affect new index, hidden Work sections and paused site remain excluded", () => {
  const entry = post("x", { title: "Publication test", visible: false });
  assert.equal(rankSearch(buildPublicSearchIndex(fixture([entry]), "fr"), "publication").length, 0);
  entry.visible = true;
  assert.equal(rankSearch(buildPublicSearchIndex(fixture([entry]), "fr"), "publication").length, 1);
  entry.visible = false;
  assert.equal(rankSearch(buildPublicSearchIndex(fixture([entry]), "fr"), "publication").length, 0);
  const data = fixture([], { nav: { skills: { visible: false } } as PortfolioData["nav"], skills: [{ id: "s", name: "secretwork" }] });
  assert.equal(rankSearch(buildPublicSearchIndex(data, "fr"), "secretwork").length, 0);
  assert.equal(buildPublicSearchIndex(fixture([post("a")], { comingSoon: { enabled: true, title: "Paused" } }), "fr").length, 0);
});
test("native English and cached translations remain searchable", () => {
  const index = buildPublicSearchIndex(fixture([post("a")]), "en");
  assert.equal(rankSearch(index, "school").length, 1);
  assert.equal(rankSearch(index, "ecole").length, 0);
  const translated = applyCachedSearchTranslations(index, new Map([["Education", "Educación"]]));
  assert.equal(rankSearch(translated, "educacion")[0].title, "Educación");
});


test("stored publication link cards and legacy preview frames cannot leak a stale private synopsis", () => {
  const hidden = post("12345678-private", { visible: false, title: "hidden title" });
  const published = post("public", {
    title: "Public article",
    description: "<p>Public words</p><blockquote class='rich-link-card'><a href='/notes/12345678-private'>staleprivateexcerpt</a></blockquote><blockquote class='ghost-link-card'>staleghostexcerpt</blockquote>[[MEDIA:media12345]][[NOTE:note12345]]",
    inlineMedia: [{ id: "frame12345", type: "text", format: "rich", title: "staleprivateframe", body: "<p>staleprivatesynopsis</p><p><a href='/notes/12345678-private'>Lire</a></p>" }]
  });
  const index = buildPublicSearchIndex(fixture([hidden,published]), "fr");
  for (const term of ["staleprivateexcerpt","staleghostexcerpt","staleprivateframe","staleprivatesynopsis","media12345","note12345"]) assert.equal(rankSearch(index,term).length,0,term);
  assert.equal(rankSearch(index,"public words").length,1);
});
