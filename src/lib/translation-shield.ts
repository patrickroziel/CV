/**
 * Keeps universe names, the author's name and domain names out of the
 * paid translator. Ordinary lowercase words, including "notes" or "scope",
 * stay translatable. "Work in progress" is an English phrase, not the Work universe.
 */

export type PlannedPart = {
  lead: string;
  core: string;
  trail: string;
  send: boolean;
};

const ORDINARY_PHRASE = /Work in progress/g;

function keepPatterns() {
  return [
    /https?:\/\/[^\s<>"']+/gi,
    /Patrick Roziel/g,
    /Patrick ROZIEL/g,
    /\bRoziel\b/g,
    /\bpatrickroziel\b/gi,
    /\b(?:Lights|Notes|Scope|Work|Light)\b/g,
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:co\.uk|com|org|net|fr|io|me|dev|app|info|eu|tv|be|ch|ma|dz|tn|de|uk|gov|edu)(?:\/[^\s<>"']*)?/gi,
  ];
}

function blockedRanges(text: string) {
  const ranges: Array<[number, number]> = [];
  for (const match of text.matchAll(ORDINARY_PHRASE)) {
    const start = match.index ?? 0;
    ranges.push([start, start + match[0].length]);
  }
  return ranges;
}

function overlaps(start: number, end: number, ranges: Array<[number, number]>) {
  return ranges.some(([from, to]) => start < to && end > from);
}

export function planTranslation(text: string): { parts: PlannedPart[]; billable: string[] } {
  const blocked = blockedRanges(text);
  const found: Array<{ start: number; end: number }> = [];
  for (const pattern of keepPatterns()) {
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      if (!match[0] || overlaps(start, end, blocked)) continue;
      found.push({ start, end });
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept: Array<{ start: number; end: number }> = [];
  let cursor = 0;
  for (const span of found) {
    if (span.start < cursor) continue;
    kept.push(span);
    cursor = span.end;
  }

  const billable: string[] = [];
  const parts: PlannedPart[] = [];
  const pushLiteral = (value: string) => {
    if (value) parts.push({ lead: "", core: value, trail: "", send: false });
  };
  let at = 0;
  for (const span of kept) {
    if (span.start > at) pushTranslatable(text.slice(at, span.start), parts, billable);
    pushLiteral(text.slice(span.start, span.end));
    at = span.end;
  }
  if (at < text.length) pushTranslatable(text.slice(at), parts, billable);
  if (!parts.length) pushLiteral(text);
  return { parts, billable };
}

function pushTranslatable(value: string, parts: PlannedPart[], billable: string[]) {
  if (!value) return;
  if (!/\p{L}/u.test(value)) {
    parts.push({ lead: "", core: value, trail: "", send: false });
    return;
  }
  const lead = value.match(/^\s*/)?.[0] ?? "";
  const trail = value.match(/\s*$/)?.[0] ?? "";
  const core = value.slice(lead.length, value.length - trail.length);
  if (!/\p{L}/u.test(core)) {
    parts.push({ lead: "", core: value, trail: "", send: false });
    return;
  }
  billable.push(core);
  parts.push({ lead, core, trail, send: true });
}

export function applyTranslation(parts: PlannedPart[], translated: string[], cursor = { i: 0 }) {
  let out = "";
  for (const part of parts) {
    if (!part.send) {
      out += part.core;
      continue;
    }
    const next = translated[cursor.i] ?? part.core;
    cursor.i += 1;
    out += `${part.lead}${next}${part.trail}`;
  }
  return out;
}

export function stitchTranslations(texts: string[], translated: string[]) {
  const cursor = { i: 0 };
  return texts.map((text) => applyTranslation(planTranslation(text).parts, translated, cursor));
}

export function billableChars(texts: string[]) {
  return texts.reduce((sum, text) => sum + planTranslation(text).billable.reduce((inner, part) => inner + part.length, 0), 0);
}

export function hasTranslatableProse(text: string) {
  return planTranslation(text).billable.length > 0;
}

export function dialectCoverageComplete(texts: string[], translations: string[]) {
  return texts.every((text, index) => {
    const value = translations[index] ?? "";
    if (value !== text) return true;
    return !hasTranslatableProse(text);
  });
}
