import { test } from "node:test";
import assert from "node:assert/strict";
import { acquireCoverSlot, browserCanPlayCover, coverMotionUrl, inspectCoverVideo, isCoverVideoUrl, resetCoverSlots, webmPlaybackSupport } from "../src/lib/cover-motion";
import { previewFromPublication } from "../src/lib/internal-publication";
import { visibleCoverUrl } from "../src/lib/post-publication";
import { normalizeSocialPost } from "../src/lib/storage";
import type { SocialPost } from "../src/lib/types";

const still = "https://media.patrickroziel.com/patrick-roziel/social/cover.jpg";
const motion = "https://media.patrickroziel.com/patrick-roziel/social/cover.mp4";

test("a cover video is optional and never replaces the still image used by cards and sharing", () => {
  const post = { coverSource: "cloudflare", bookCoverUrl: still, coverVideoUrl: motion } as SocialPost;
  assert.equal(visibleCoverUrl(post), still);
  assert.equal(coverMotionUrl(post), motion);
  assert.equal(coverMotionUrl({ ...post, coverSource: "wip" }), null);
  assert.equal(visibleCoverUrl({ coverSource: "cloudflare", bookCoverUrl: motion }), null);
  const preview = previewFromPublication({ ...post, id: "abcdefgh", title: "Titre public", universe: "notes", description: "Texte" } as SocialPost);
  assert.equal(preview.image, still);
  assert.equal(preview.image.includes(".mp4"), false);
});

test("cover files are refused outside the short MP4 or WebM limits", () => {
  assert.equal(isCoverVideoUrl("https://example.com/film.mp4"), false);
  assert.equal(isCoverVideoUrl("https://media.patrickroziel.com/film.mov"), false);
  assert.equal(isCoverVideoUrl(motion), true);
  assert.match(inspectCoverVideo({ name: "film.mov", type: "video/quicktime", size: 1000, duration: 8, width: 1280, height: 720 }).error ?? "", /MOV/);
  assert.match(inspectCoverVideo({ name: "long.mp4", type: "video/mp4", size: 1000, duration: 30, width: 1280, height: 720 }).error ?? "", /6 et 10/);
  assert.match(inspectCoverVideo({ name: "heavy.mp4", type: "video/mp4", size: 13 * 1024 * 1024, duration: 8, width: 1280, height: 720 }).error ?? "", /12 Mo/);
  const accepted = inspectCoverVideo({ name: "loop.mp4", type: "video/mp4", size: 4 * 1024 * 1024, duration: 8, width: 1280, height: 720 });
  assert.equal(accepted.error, null);
  const webm = inspectCoverVideo({ name: "loop.webm", type: "video/webm", size: 2 * 1024 * 1024, duration: 6, width: 1280, height: 720, webmSupport: "yes" });
  assert.equal(webm.error, null);
  assert.match(webm.notice ?? "", /peut lire ce WebM/);
  assert.doesNotMatch(webm.notice ?? "", /n’est pas lu/);
  const unsupported = inspectCoverVideo({ name: "loop.webm", type: "video/webm", size: 2 * 1024 * 1024, duration: 6, width: 1280, height: 720, webmSupport: "no" });
  assert.equal(unsupported.error, null);
  assert.match(unsupported.notice ?? "", /ne décode pas le WebM/);
  assert.match(inspectCoverVideo({ name: "loop.webm", type: "video/webm", size: 2 * 1024 * 1024, duration: 6, width: 1280, height: 720 }).notice ?? "", /17\.4/);
  assert.equal(webmPlaybackSupport(), "unknown");
  assert.equal(browserCanPlayCover(motion), true);
});

test("only two feed covers can hold a playback slot", () => {
  resetCoverSlots();
  const first = acquireCoverSlot();
  const second = acquireCoverSlot();
  assert.equal(acquireCoverSlot(), null);
  first?.release();
  assert.ok(acquireCoverSlot());
  second?.release();
  resetCoverSlots();
});

test("existing posts without a video stay unchanged by normalization", () => {
  const stored = { id: "post-1", title: "Titre", description: "Texte", date: "2026-01-01", bookCoverUrl: still, coverSource: "cloudflare", visible: true, tags: [], universe: "notes" };
  const normalized = normalizeSocialPost(stored as Partial<SocialPost>, 0);
  assert.ok(normalized);
  assert.equal("coverVideoUrl" in (normalized ?? {}), false);
  assert.equal(normalized?.bookCoverUrl, still);
  const replaced = normalizeSocialPost({ ...stored, coverVideoUrl: "https://media.patrickroziel.com/patrick-roziel/social/other.webm", coverVideoName: "other.webm" } as Partial<SocialPost>, 0);
  assert.equal(replaced?.bookCoverUrl, still);
  assert.equal(replaced?.coverVideoUrl, "https://media.patrickroziel.com/patrick-roziel/social/other.webm");
  const cleared = normalizeSocialPost({ ...stored, coverVideoUrl: null, coverVideoName: null } as Partial<SocialPost>, 0);
  assert.equal(cleared?.bookCoverUrl, still);
  assert.equal(cleared?.coverVideoUrl, null);
});
