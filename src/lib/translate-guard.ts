/**
 * In-memory gate for /api/translate. It does not read or write Cloudflare R2.
 * One isolate only: it stops a burst before the serverless function and the
 * ledger, and it is sized for a long chapter plus several articles.
 */

export const TRANSLATE_MAX_BODY = 80_000;
export const TRANSLATE_BURST_LIMIT = 40;
export const TRANSLATE_BURST_WINDOW_MS = 10_000;
export const TRANSLATE_SUSTAINED_LIMIT = 240;
export const TRANSLATE_SUSTAINED_WINDOW_MS = 10 * 60_000;
const MAX_KEYS = 2_000;

const AUTOMATED = /googlebot|bingbot|duckduckbot|baiduspider|yandex|facebookexternalhit|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|applebot|petalbot|ahrefs|semrush|dotbot|crawler|spider|headlesschrome|gptbot|claudebot|bytespider|google-inspectiontool/i;

export type TranslateBucket = { stamp: number; count: number; longStamp: number; longCount: number };

export type TranslateGateInput = {
  method: string;
  contentType: string | null;
  contentLength: string | null;
  userAgent: string | null;
  ip: string;
};

export type TranslateGateDecision =
  | { action: "allow" }
  | { action: "reject"; status: number; error: string; budget?: "rate"; retryAfter?: number };

export function gateTranslateRequest(
  input: TranslateGateInput,
  store: Map<string, TranslateBucket>,
  now: number,
): TranslateGateDecision {
  if (input.method !== "POST") {
    return { action: "reject", status: 405, error: "Méthode non autorisée." };
  }
  const agent = input.userAgent?.trim() ?? "";
  if (!agent || AUTOMATED.test(agent)) {
    return { action: "reject", status: 403, error: "Requête de traduction refusée." };
  }
  const type = input.contentType?.toLowerCase() ?? "";
  if (!type.includes("application/json")) {
    return { action: "reject", status: 415, error: "Requête de traduction invalide." };
  }
  if (input.contentLength != null && input.contentLength !== "") {
    const length = Number(input.contentLength);
    if (!Number.isFinite(length) || length > TRANSLATE_MAX_BODY) {
      return { action: "reject", status: 413, error: "Requête de traduction trop volumineuse." };
    }
  }
  const slot = consumeTranslateSlot(store, input.ip || "unknown", now);
  if (!slot.ok) {
    return {
      action: "reject",
      status: 429,
      error: "Trop de traductions en même temps. Réessayez dans un instant.",
      budget: "rate",
      retryAfter: slot.retryAfter,
    };
  }
  return { action: "allow" };
}

export function consumeTranslateSlot(store: Map<string, TranslateBucket>, key: string, now: number) {
  let bucket = store.get(key);
  if (!bucket) {
    if (store.size >= MAX_KEYS) {
      const oldest = store.keys().next().value;
      if (oldest) store.delete(oldest);
    }
    bucket = { stamp: now, count: 0, longStamp: now, longCount: 0 };
    store.set(key, bucket);
  }
  if (now - bucket.stamp >= TRANSLATE_BURST_WINDOW_MS) {
    bucket.stamp = now;
    bucket.count = 0;
  }
  if (now - bucket.longStamp >= TRANSLATE_SUSTAINED_WINDOW_MS) {
    bucket.longStamp = now;
    bucket.longCount = 0;
  }
  if (bucket.count >= TRANSLATE_BURST_LIMIT) {
    const retryAfter = Math.max(1, Math.ceil((bucket.stamp + TRANSLATE_BURST_WINDOW_MS - now) / 1000));
    return { ok: false as const, retryAfter };
  }
  if (bucket.longCount >= TRANSLATE_SUSTAINED_LIMIT) {
    const retryAfter = Math.max(1, Math.ceil((bucket.longStamp + TRANSLATE_SUSTAINED_WINDOW_MS - now) / 1000));
    return { ok: false as const, retryAfter };
  }
  bucket.count += 1;
  bucket.longCount += 1;
  return { ok: true as const };
}
