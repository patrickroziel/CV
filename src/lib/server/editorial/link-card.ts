import "server-only";
import { assertEnabled, EditorialError, requireScope, type Principal } from "./config";
import { validateRichText } from "./model";
import { storeVerifiedPublicImage } from "./import-url";
import { isPublicPreviewHost, resolveLinkPreview, type PreviewIo } from "@/lib/server/link-preview";

const MAX = 4 * 1024 * 1024;
const escapeText = (value: string) => value.replace(/[&<>"']/g, (c) => c === "&" ? "&" + "amp;" : c === "<" ? "&" + "lt;" : c === ">" ? "&" + "gt;" : c === '"' ? "&" + "quot;" : "&" + "#39;");
export function linkCardHtml(input: { url: string; host: string; title: string; description?: string; image?: string; ghost?: boolean }) {
  const image = input.image ? `<img class="rich-link-card-img" src="${escapeText(input.image)}" alt="">` : "";
  const description = input.description?.trim() ? `<span class="rich-link-card-desc">${escapeText(input.description.trim().slice(0, 240))}</span>` : "";
  const classes = input.ghost ? "rich-link-card ghost-link-card" : "rich-link-card";
  return `<blockquote class="${classes}" contenteditable="false"><a href="${escapeText(input.url)}" target="_blank" rel="noopener noreferrer">${image}<span class="rich-link-card-copy"><span class="rich-link-card-host">${escapeText(input.host.slice(0, 80))}</span><span class="rich-link-card-title">${escapeText(input.title.slice(0, 180))}</span>${description}</span></a></blockquote>`;
}
async function hostedImage(raw: string, io: PreviewIo & { publish?: (bytes: Uint8Array) => Promise<string> }) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password) return "";
  if (url.hostname === "media.patrickroziel.com") return url.toString();
  const request = io.fetch ?? fetch;
  let current = url;
  for (let hop = 0; hop < 4; hop += 1) {
    if (!(await isPublicPreviewHost(current.hostname, io.lookup))) return "";
    const response = await request(current, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return "";
      const next = new URL(location, current);
      if (next.protocol !== "https:") return "";
      current = next;
      continue;
    }
    if (!response.ok || !response.body || Number(response.headers.get("content-length") ?? 0) > MAX) return "";
    const chunks: Uint8Array[] = []; let size = 0; const reader = response.body.getReader();
    try {
      for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > MAX) return ""; chunks.push(value); }
    } finally { reader.releaseLock(); }
    try { return await storeVerifiedPublicImage(Buffer.concat(chunks), io.publish ? async (input) => io.publish!(input.bytes) : undefined); }
    catch { return ""; }
  }
  return "";
}
export async function editorialLinkPreview(principal: Principal, input: { url: string }, io: PreviewIo & { publish?: (bytes: Uint8Array) => Promise<string> } = {}) {
  assertEnabled(); requireScope(principal, "editorial:read"); requireScope(principal, "editorial:media");
  const result = await resolveLinkPreview(input.url, { ...io, httpsOnly: true });
  if (!result.ok) throw new EditorialError("link_preview", result.error, result.status);
  const image = result.preview.image ? await hostedImage(result.preview.image, io) : "";
  const html = linkCardHtml({ ...result.preview, image });
  validateRichText(html);
  return { ...result.preview, image, html, imageDisplayed: Boolean(image), instruction: "Insérer html tel quel dans description, à l’emplacement voulu. Appeler une fois par carte. Ne pas réécrire les balises ni l’URL source." };
}
