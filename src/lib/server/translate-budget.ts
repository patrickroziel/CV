import "server-only";

import { BlobConflictError, blobReady, readJsonBlobVersioned, writeJsonBlob } from "@/lib/server/json-blob";

export const DEFAULT_MONTHLY_CHAR_CAP = 200_000;
export const DEFAULT_DAILY_CHAR_CAP = 40_000;
const CACHE_LIMIT = 1_200;

export type TranslateLedger = {
  month: string;
  monthChars: number;
  day: string;
  dayChars: number;
};

export type BudgetDecision = "ok" | "capped" | "unavailable";

function positiveInt(value: string | undefined, fallback: number) {
  if (value == null || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.floor(parsed);
}

export function monthlyCharCap() {
  return positiveInt(process.env.TRANSLATE_MONTHLY_CHAR_CAP, DEFAULT_MONTHLY_CHAR_CAP);
}

export function dailyCharCap() {
  return positiveInt(process.env.TRANSLATE_DAILY_CHAR_CAP, DEFAULT_DAILY_CHAR_CAP);
}

export function nextLedger(
  current: TranslateLedger | null,
  chars: number,
  now = new Date(),
  monthly = monthlyCharCap(),
  daily = dailyCharCap(),
): { decision: BudgetDecision; ledger: TranslateLedger | null } {
  const month = now.toISOString().slice(0, 7);
  const day = now.toISOString().slice(0, 10);
  const sameMonth = current?.month === month;
  const sameDay = sameMonth && current?.day === day;
  const monthChars = sameMonth ? current.monthChars : 0;
  const dayChars = sameDay ? current.dayChars : 0;
  if (monthChars + chars > monthly || dayChars + chars > daily) {
    return { decision: "capped", ledger: null };
  }
  return {
    decision: "ok",
    ledger: {
      month,
      monthChars: monthChars + chars,
      day,
      dayChars: dayChars + chars,
    },
  };
}

/** Reserve characters in the shared R2 ledger. Refuses the paid call when the cap or the store is unavailable. */
export async function reserveTranslationChars(chars: number): Promise<BudgetDecision> {
  if (chars <= 0) return "ok";
  if (!blobReady()) return "unavailable";
  for (let attempt = 0; attempt < 6; attempt += 1) {
    let current: { value: TranslateLedger; etag: string } | null = null;
    try {
      current = await readJsonBlobVersioned<TranslateLedger>("translate-budget");
    } catch {
      return "unavailable";
    }
    const next = nextLedger(current?.value ?? null, chars);
    if (next.decision !== "ok" || !next.ledger) return "capped";
    try {
      await writeJsonBlob("translate-budget", next.ledger, { etag: current?.etag ?? null });
      return "ok";
    } catch (error) {
      if (error instanceof BlobConflictError) continue;
      return "unavailable";
    }
  }
  return "unavailable";
}

export async function readDurableTranslations(target: string, texts: string[]) {
  const found = new Map<string, string>();
  if (!blobReady() || !texts.length) return found;
  try {
    const stored = await readJsonBlobVersioned<Record<string, string>>(`tcache-${target.toLowerCase()}`);
    const entries = stored?.value ?? {};
    for (const text of texts) {
      const hit = entries[text];
      if (typeof hit === "string" && hit) found.set(text, hit);
    }
  } catch {
    return found;
  }
  return found;
}

export async function rememberDurableTranslations(target: string, pairs: Array<[string, string]>) {
  if (!blobReady() || !pairs.length) return;
  const name = `tcache-${target.toLowerCase()}`;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const stored = await readJsonBlobVersioned<Record<string, string>>(name);
      const entries = { ...(stored?.value ?? {}) };
      for (const [source, translated] of pairs) {
        if (source && translated) entries[source] = translated;
      }
      const keys = Object.keys(entries);
      if (keys.length > CACHE_LIMIT) {
        for (const key of keys.slice(0, keys.length - CACHE_LIMIT)) delete entries[key];
      }
      await writeJsonBlob(name, entries, { etag: stored?.etag ?? null });
      return;
    } catch (error) {
      if (error instanceof BlobConflictError) continue;
      return;
    }
  }
}
