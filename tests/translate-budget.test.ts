import { test } from "node:test";
import assert from "node:assert/strict";
import { nextLedger, reserveTranslationChars, type TranslateLedger } from "../src/lib/server/translate-budget";

const now = new Date("2026-12-03T12:00:00.000Z");

test("the ledger refuses a request that would pass the daily or monthly cap", () => {
  const under = nextLedger({ month: "2026-12", monthChars: 100, day: "2026-12-03", dayChars: 100 }, 50, now, 200, 200);
  assert.equal(under.decision, "ok");
  assert.equal(under.ledger?.monthChars, 150);
  assert.equal(under.ledger?.dayChars, 150);

  const daily = nextLedger({ month: "2026-12", monthChars: 100, day: "2026-12-03", dayChars: 100 }, 50, now, 10_000, 140);
  assert.equal(daily.decision, "capped");
  assert.equal(daily.ledger, null);

  const monthly = nextLedger({ month: "2026-12", monthChars: 190, day: "2026-12-03", dayChars: 10 }, 20, now, 200, 10_000);
  assert.equal(monthly.decision, "capped");
});

test("a new day and a new month reset only the period that changed", () => {
  const nextDay = nextLedger(
    { month: "2026-12", monthChars: 180, day: "2026-12-02", dayChars: 180 },
    30,
    now,
    250,
    40,
  );
  assert.equal(nextDay.decision, "ok");
  assert.equal(nextDay.ledger?.monthChars, 210);
  assert.equal(nextDay.ledger?.dayChars, 30);

  const nextMonth = nextLedger(
    { month: "2026-11", monthChars: 200, day: "2026-11-30", dayChars: 200 },
    25,
    now,
    200,
    40,
  );
  assert.equal(nextMonth.decision, "ok");
  assert.equal(nextMonth.ledger?.month, "2026-12");
  assert.equal(nextMonth.ledger?.monthChars, 25);
  assert.equal(nextMonth.ledger?.dayChars, 25);
});

test("simulated shared ledger: first creation and concurrent reserves never pass the cap", async () => {
  const now = new Date("2026-12-03T12:00:00Z");
  const box: { cell: { value: TranslateLedger; etag: string } | null } = { cell: null };
  let serial = 0;

  async function reserve(chars: number) {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const current = box.cell;
      await Promise.resolve();
      const next = nextLedger(current?.value ?? null, chars, now, 100, 40);
      if (next.decision !== "ok" || !next.ledger) return "capped" as const;
      await Promise.resolve();
      if (current == null) {
        if (box.cell !== null) continue;
        box.cell = { value: next.ledger, etag: String(++serial) };
        return "ok" as const;
      }
      if (!box.cell || box.cell.etag !== current.etag) continue;
      box.cell = { value: next.ledger, etag: String(++serial) };
      return "ok" as const;
    }
    return "unavailable" as const;
  }

  const firstWave = await Promise.all(Array.from({ length: 8 }, () => reserve(10)));
  assert.equal(box.cell?.value.dayChars, 40);
  assert.equal(box.cell?.value.monthChars, 40);
  assert.equal(firstWave.filter((result) => result === "ok").length, 4);
  assert.ok(firstWave.every((result) => result === "ok" || result === "capped"));

  const second = await reserve(1);
  assert.equal(second, "capped");
  assert.equal(box.cell?.value.dayChars, 40);
});

test("without the shared store, paid translation stays closed", async () => {
  assert.equal(await reserveTranslationChars(0), "ok");
  assert.equal(await reserveTranslationChars(12), "unavailable");
});
