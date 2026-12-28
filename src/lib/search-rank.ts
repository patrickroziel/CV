import type { SearchEntry, SearchResult, SearchFilter } from "./search";
export function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/(\p{Script=Latin})\p{M}+/gu, "$1").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();
}
function tokens(value: string) { return normalizeSearch(value).split(/\s+/).filter(Boolean); }
function matchToken(query: string, words: string[]) {
  if (words.includes(query)) return 1;
  if (/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Thai}/u.test(query) && query.length >= 2 && words.some(word => word.includes(query))) return 1;
  if (query.length >= 4 && words.some(word => word === query + "s" || word + "s" === query || word === query + "es" || word + "es" === query)) return .9;
  return query.length >= 4 && words.some(word => word.startsWith(query)) ? .65 : 0;
}
function excerpt(value: string, terms: string[]) {
  const words = value.split(/\s+/);
  const hit = words.findIndex(word => terms.some(term => matchToken(term, tokens(word)) > 0));
  const start = Math.max(0, hit - 9);
  const snippet = words.slice(start, start + 35).join(" ").slice(0, 240);
  return (start ? "…" : "") + snippet + (start + 35 < words.length || snippet.length === 240 ? "…" : "");
}
export function rankSearch(index: SearchEntry[], query: string, filter: SearchFilter = "all", limit = 30): SearchResult[] {
  const phrase = normalizeSearch(query);
  const terms = [...new Set(tokens(query))].slice(0, 12);
  if (!terms.length) return [];
  return index.flatMap(entry => {
    if (filter !== "all" && entry.universe !== filter) return [];
    const fields = entry.fields.map(field => ({ ...field, words: tokens(field.text), normalized: normalizeSearch(field.text) }));
    const scores = terms.map(term => Math.max(0, ...fields.map(field => field.weight * matchToken(term, field.words))));
    if (scores.some(score => !score)) return [];
    const phraseBonus = Math.max(0, ...fields.map(field => field.normalized.includes(phrase) ? field.weight * .3 : 0));
    const score = scores.reduce((sum, n) => sum + n, 0) + phraseBonus;
    const relevant = fields.filter(field => field.weight < 100).sort((a, b) => {
      const relevance = (f: typeof a) => terms.reduce((sum, term) => sum + matchToken(term, f.words), 0);
      return relevance(b) - relevance(a) || b.weight - a.weight;
    })[0];
    return [{ score, result: { id: entry.id, universe: entry.universe, href: entry.href, title: entry.title, excerpt: excerpt(relevant?.text || entry.title, terms) } }];
  }).sort((a, b) => b.score - a.score || a.result.id.localeCompare(b.result.id)).slice(0, limit).map(row => row.result);
}

