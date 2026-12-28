import { DomUtils, parseDocument } from "htmlparser2";
import { plainRichText } from "./public-rich-text";

export type ArticlePartDraft = {
  title: string;
  body: string;
};

const PART_HEADING = /<h2\b[^>]*>([\s\S]*?)<\/h2>/gi;

function textOf(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, (char) => {
    if (char === "&") return "\u0026amp;";
    if (char === "<") return "\u0026lt;";
    if (char === ">") return "\u0026gt;";
    return "\u0026quot;";
  });
}

export type ArticleSection = { id: string; label: string; number: string };

export function articleBodyId(section: "notes" | "air", postId: string) {
  return `${section === "notes" ? "note" : "air"}-body-${postId}`;
}

/** Derive display numbers and link targets once, before the reader splits around embeds. */
export function prepareArticleParts(source: string, bodyId: string, inCard = false, book = false) {
  const parts: ArticleSection[] = [];
  if (!/<h[23]\b/i.test(source)) return { html: source, parts };

  const doc = parseDocument(source);
  if (book) {
    // Merge a conclusion label and its immediately following subtitle without touching prose.
    const candidates = DomUtils.findAll(el => el.name === "h2", doc.children);
    for (const heading of candidates) {
      const label = plainRichText(DomUtils.getInnerHTML(heading)).trim();
      if (!/^(conclusion|zakończenie|podsumowanie)$/iu.test(label)) continue;
      const next = DomUtils.nextElementSibling(heading);
      if (next?.name !== "h3") continue;
      const subtitle = plainRichText(DomUtils.getInnerHTML(next)).trim();
      if (!subtitle) continue;
      for (const node of parseDocument(" – ").children) DomUtils.appendChild(heading, node);
      for (const node of [...next.children]) DomUtils.appendChild(heading, node);
      DomUtils.removeElement(next);
    }
  }
  const headings = DomUtils.findAll(el => el.name === "h2" || el.name === "h3", doc.children);
  let parentNumber = "";
  const ids = new Set<string>();
  let nextH2 = 0;
  let nextH3 = 0;
  let child = 0;
  for (const heading of headings) {
    const isH2 = heading.name === "h2";
    // Existing fragment URLs use the source h2 index, including empty editor slots.
    const index = isH2 ? nextH2++ : nextH3++;
    const label = plainRichText(DomUtils.getInnerHTML(heading)).replace(/\s+/g, " ").trim();
    if (!isPartTitle(label)) continue;
    const primary = isH2 || !parentNumber;
    const canonical = `part-${isH2 ? index : `sub-${index}`}-${bodyId}`;
    const saved = heading.attribs.id;
    let id = /^part-[\w-]{1,160}$/.test(saved || "") && !ids.has(saved) ? saved : canonical;
    while (ids.has(id)) id += "-section";
    ids.add(id);
    const number = primary
      ? String(parts.length + 1).padStart(2, "0")
      : `${parentNumber}.${++child}`;
    if (primary) parts.push({ id, label, number });
    if (isH2) {
      parentNumber = number;
      child = 0;
    }
    heading.attribs["data-section-number"] = number;
    if (inCard) delete heading.attribs.id;
    else heading.attribs.id = id;
  }
  return { html: DomUtils.getOuterHTML(doc.children, { encodeEntities: "utf8" }), parts };
}

function isPartTitle(text: string) {
  const title = text.trim();
  return title !== "" && title.toLocaleLowerCase("fr") !== "titre de la partie";
}

/** Split a saved article into titled blocks. Text before the first title stays as the opening block. */
export function splitArticleParts(html: string): ArticlePartDraft[] {
  const source = html || "";
  const matches = [...source.matchAll(PART_HEADING)];
  if (!matches.length) return [{ title: "", body: source }];
  const blocks: ArticlePartDraft[] = [];
  const before = source.slice(0, matches[0].index ?? 0).trim();
  if (before) blocks.push({ title: "", body: before });
  matches.forEach((match, index) => {
    const start = (match.index ?? 0) + match[0].length;
    const end = matches[index + 1]?.index ?? source.length;
    const title = textOf(match[1] ?? "");
    blocks.push({
      title: title.toLocaleLowerCase("fr") === "titre de la partie" ? "" : title,
      body: source.slice(start, end).trim(),
    });
  });
  return blocks.length ? blocks : [{ title: "", body: "" }];
}

/** Rebuild the HTML the reader already understands. A title is written only when it is filled in. */
export function joinArticleParts(parts: ArticlePartDraft[]) {
  const chunks: string[] = [];
  for (const part of parts) {
    const title = part.title.trim();
    const body = part.body.trim();
    if (!title && !body) continue;
    if (title) chunks.push(`<h2 class="air-part-title">${escapeHtml(title)}</h2>`);
    if (body) chunks.push(body);
  }
  return chunks.join("");
}
