import { DomUtils, parseDocument } from "htmlparser2";
import { isStandaloneReference } from "./public-rich-text";
import { looksLikeHtml, toEditableHtml } from "./sanitize-html";

type RichNode = ReturnType<typeof parseDocument>["children"][number];
type TextNode = Extract<RichNode, { data: string; type: "text" }>;
const marker = /\[\[(?:NOTE|MEDIA):[a-zA-Z0-9_-]{8,80}\]\]/g;
const wordBreaks = new Intl.Segmenter("en", { granularity: "word" });

function fittingText(text: string, available: number) {
  let end = 0;
  for (const { index, segment } of wordBreaks.segment(text)) {
    if (index + segment.length > available) break;
    end = index + segment.length;
  }
  return text.slice(0, end).trimEnd();
}

/** End the DOM range at the last visible prose, keeping its paragraph and inline ancestors. */
export function publicationExcerpt(source: string, limit: number) {
  const clean = source.replace(marker, "");
  const doc = parseDocument(looksLikeHtml(clean) ? clean : toEditableHtml(clean));
  let remaining = limit;
  let last: TextNode | undefined;
  let stopped = false;
  let pendingHeading = false;
  let skippedMedia = clean !== source;

  function visit(node: RichNode) {
    if (stopped) return;
    if (node.type === "text") {
      if (!node.data.trim()) return;
      if (node.data.length > remaining) {
        const prefix = fittingText(node.data, remaining);
        if (prefix.trim()) {
          node.data = prefix;
        } else if (!last) {
          // A single unbroken word can exceed the budget. Keep it legible in any script.
          node.data = wordBreaks.segment(node.data.trim()).containing(0)?.segment || "";
        } else {
          stopped = true;
          return;
        }
        stopped = true;
      }
      remaining -= node.data.length;
      last = node;
      pendingHeading = false;
      return;
    }
    if (node.type !== "tag") return;
    if (((node.name === "p" || node.name === "div") && isStandaloneReference(node.children)) ||
        /^(img|iframe|video|audio|figure|object|template|svg|math)$/.test(node.name) ||
        /(?:^|\s)(?:rich-link-card|ghost-link-card)(?:\s|$)/.test(node.attribs.class || "")) {
      skippedMedia = true;
      DomUtils.removeElement(node);
      return;
    }
    if (/^h[1-6]$/.test(node.name)) {
      remaining -= DomUtils.innerText(node).trim().length;
      // Even a long opening title needs a little room for its first sentence.
      if (!last) remaining = Math.max(remaining, 64);
      pendingHeading = true;
      return;
    }
    for (const item of [...node.children]) visit(item);
  }

  for (const node of [...doc.children]) visit(node);
  const truncated = stopped || pendingHeading;
  if (!last) return { html: "", hasMore: truncated || skippedMedia };
  if (truncated) {
    last.data = last.data.trimEnd();
    if (!/[.!?…。！？][»”’'"]?$/u.test(last.data)) last.data += "…";
    for (let node: RichNode | null = last; node && node.type !== "root"; node = node.parent) {
      while (node.next) DomUtils.removeElement(node.next);
    }
  }
  return { html: DomUtils.getOuterHTML(doc.children, { encodeEntities: "utf8" }), hasMore: truncated || skippedMedia };
}
