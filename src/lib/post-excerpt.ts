import { stripHtml } from "@/lib/sanitize-html";

const MEDIA_TOKEN = /\[\[MEDIA:[a-zA-Z0-9_-]{8,80}\]\]/g;
const NOTE_TOKEN = /\[\[NOTE:[a-zA-Z0-9_-]{8,80}\]\]/g;

/** Plain lines of a post, wrapped like the Notes column. */
export function firstPostLines(html: string, count = 10, width = 72) {
  const plain = stripHtml(html || "")
    .replace(MEDIA_TOKEN, "")
    .replace(NOTE_TOKEN, "")
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
  const rows: string[] = [];
  for (const block of plain.split("\n")) {
    const words = block.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (next.length > width && line) {
        rows.push(line);
        if (rows.length >= count) return rows;
        line = word;
      } else {
        line = next;
      }
    }
    if (line) rows.push(line);
    if (rows.length >= count) break;
  }
  return rows.slice(0, count);
}

/** Text sent with a share: eleven or twelve words, then an ellipsis when the post continues. */
export function shareExcerpt(html: string, count = 12) {
  const plain = stripHtml(html || "")
    .replace(MEDIA_TOKEN, " ")
    .replace(NOTE_TOKEN, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = plain.split(" ").filter(Boolean);
  if (!words.length) return "";
  const taken = words.slice(0, count);
  return words.length > count ? `${taken.join(" ")}...` : taken.join(" ");
}
