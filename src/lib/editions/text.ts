import { parseDocument } from "htmlparser2";
type ChildNode = ReturnType<typeof parseDocument>["children"][number];
import { createHash } from "node:crypto";

export type Dictionary = Record<string, string>;
type Piece = { start: number; end: number; text: string; html: boolean };
const protectedText = /(\[\[[^\]]+\]\]|https?:\/\/[^\s<>]+|[\w.+-]+@[\w.-]+\.[a-z]{2,})/giu;
export const textKey = (text: string) => createHash("sha256").update(text).digest("hex").slice(0,32);

export function textPieces(source: string): Piece[] {
  const pieces: Piece[] = [];
  function add(text: string, start: number, end: number, html: boolean) {
    if (!/\p{L}/u.test(text)) return;
    pieces.push({ start, end, text, html });
  }
  if (!/<[a-z][\s\S]*?>/i.test(source)) {
    add(source, 0, source.length, false);
    return pieces;
  }
  function visit(node: ChildNode) {
    if (node.type === "text" && node.startIndex != null && node.endIndex != null) {
      add(node.data, node.startIndex, node.endIndex + 1, true);
    } else if (node.type === "tag" && !["svg","code","pre","style","script"].includes(node.name) && node.attribs.translate !== "no" && !("data-no-translate" in node.attribs)) {
      node.children.forEach(visit);
    }
  }
  parseDocument(source, { withStartIndices: true, withEndIndices: true }).children.forEach(visit);
  return pieces;
}

export function translateField(source: string, lookup: (text: string) => string | undefined) {
  let complete = true, cursor = 0, output = "";
  for (const piece of textPieces(source)) {
    output += source.slice(cursor, piece.start);
    const value = piece.text.split(protectedText).map((part, index) => {
      const core = part.trim();
      if (index % 2 || !/\p{L}/u.test(core)) return part;
      const translated = lookup(core);
      if (!translated?.trim()) { complete = false; return part; }
      return part.slice(0, part.indexOf(core)) + translated + part.slice(part.indexOf(core) + core.length);
    }).join("");
    output += piece.html ? value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;") : value;
    cursor = piece.end;
  }
  return { text: output + source.slice(cursor), complete };
}
