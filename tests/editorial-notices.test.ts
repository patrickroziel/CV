import test from "node:test";
import assert from "node:assert/strict";
import { AIR_NOTICE_INTRO, AIR_NOTICE_REPLY, BOOK_NOTICE, airNoticeHtml, noticeDefaults } from "../src/lib/air-notices";
import { getScopeCatalog, scopeSeriesLabel } from "../src/lib/scope";
import type { SocialPost } from "../src/lib/types";

test("editorial notices follow locale and preserve custom text", () => {
  for (const fallback of [AIR_NOTICE_INTRO, AIR_NOTICE_REPLY, BOOK_NOTICE]) {
    for (const locale of ["fr", "en", "es", "pl"] as const) assert.equal(airNoticeHtml(undefined, fallback, locale), "<p>" + noticeDefaults(fallback)[locale] + "</p>");
    assert.equal(airNoticeHtml({fr:"<p>FR</p>",en:"<p>EN</p>"},fallback,"en"),"<p>EN</p>");
    assert.equal(airNoticeHtml({fr:"<p>FR</p>"},fallback,"en"),airNoticeHtml(undefined,fallback,"en"));
  }
});
test("Scope collection and episode have consistent labels", () => {
  const catalog=getScopeCatalog();
  const post={universe:"air",collectionId:"france-desillusion",episode:"Épisode 9"} as SocialPost;
  assert.equal(scopeSeriesLabel(post,catalog,"en"),"France: The Land of Disillusionment! · Episode 9");
  assert.equal(scopeSeriesLabel(post,catalog,"fr"),"La France, pays de la désillusion ! · Épisode 9");
});
