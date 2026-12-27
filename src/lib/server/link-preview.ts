import { lookup } from "node:dns/promises";
import { hostLabel, safeHref, safeImageSrc } from "@/lib/safe-href";
import { ghostSlugFromHref } from "@/lib/ghost-href";
import { internalPublicationRef, previewFromPublication } from "@/lib/internal-publication";
import { getPublicGhost, ghostShareText } from "@/lib/server/ghost-pages";
import { getPublicNote, NOTES_ORIGIN } from "@/lib/server/notes-sharing";
import { articleRoutes, type ArticleRoutes } from "@/lib/seo-article-routes";
import type { SocialPost } from "@/lib/types";

export type LinkPreview = {
  urls?:Record<string,string>; url: string; host: string; title: string; description: string; image: string; ghost: boolean; category?: string; universe?: "notes" | "air" };
type Lookup = (hostname: string) => Promise<{ address: string }[]>;
export type PreviewIo = {
  fetch?: typeof fetch;
  lookup?: Lookup;
  readGhost?: (slug: string) => Promise<{ title: string; description: string } | null>;
  readPost?: (id: string) => Promise<SocialPost | null>;
  httpsOnly?: boolean;
  routes?: ArticleRoutes;
};

function isPublicAddress(ip: string) {
  const value = ip.toLowerCase();
  if (value.includes(":")) return value !== "::" && value !== "::1" && !value.startsWith("fe80:") && !value.startsWith("fc") && !value.startsWith("fd");
  const parts = value.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  return true;
}
export async function isPublicPreviewHost(hostname: string, resolve?: Lookup) {
  const host = hostname.toLowerCase().replace(/\.+$/, "");
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  try {
    const records = await (resolve ?? ((name: string) => lookup(name, { all: true, verbatim: true })))(host);
    return records.length > 0 && records.every((record) => isPublicAddress(record.address));
  } catch { return false; }
}
function decodeEntities(value: string) {
  const named: Record<string, string> = { amp: "&", nbsp: " ", quot: "\"", lt: "<", gt: ">", apos: "'" };
  return value.replace(/<[^>]+>/g, " ").replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16))).replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num))).replace(/&([a-z]+);/gi, (all, name) => named[name.toLowerCase()] ?? all).replace(/\s+/g, " ").trim();
}
function metaContent(html: string, key: string) {
  const needle = key.toLowerCase();
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase() !== needle) continue;
    const content = tag.match(/content\s*=\s*["']([^"']*)["']/i)?.[1];
    if (content) return decodeEntities(content);
  }
  return "";
}
async function readLimited(response: Response, max: number) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let received = 0;
  while (received < max) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    received += value.byteLength;
    chunks.push(value);
  }
  await reader.cancel().catch(() => undefined);
  return new TextDecoder().decode(Buffer.concat(chunks)).slice(0, max);
}
async function fetchHtml(start: URL, io: PreviewIo) {
  const request = io.fetch ?? fetch;
  let current = start;
  for (let hop = 0; hop < 4; hop += 1) {
    if (!(await isPublicPreviewHost(current.hostname, io.lookup))) return null;
    const response = await request(current, { redirect: "manual", headers: { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0 (compatible; PatrickRozielPreview/1.0)" }, signal: AbortSignal.timeout(7000) });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return null;
      const next = new URL(location, current);
      if (io.httpsOnly ? next.protocol !== "https:" : next.protocol !== "http:" && next.protocol !== "https:") return null;
      current = next;
      continue;
    }
    if (!response.ok) return null;
    const type = response.headers.get("content-type") ?? "";
    if (type && !/text\/html|application\/xhtml/i.test(type)) return null;
    return { url: current, html: await readLimited(response, 280_000) };
  }
  return null;
}
export async function resolveLinkPreview(raw: string, io: PreviewIo = {}): Promise<{ ok: true; preview: LinkPreview } | { ok: false; status: 400 | 422; error: string }> {
  const href = safeHref(raw);
  if (!href || (io.httpsOnly ? !/^https:\/\//i.test(href) : !/^https?:\/\//i.test(href))) return { ok: false, status: 400, error: "Adresse invalide" };
  const publication = internalPublicationRef(href,io.routes);
  if (publication?.kind === "notes" || publication?.kind === "air") {
    let post: SocialPost | null = null;
    try {
      post = io.readPost ? await io.readPost(publication.id) : await getPublicNote(publication.id,publication.kind);
    } catch {
      post = null;
    }
    const matches = Boolean(post) && (publication.kind === "air" ? post?.universe === "air" : post?.universe !== "air") && post?.visible !== false;
    if (!matches || !post) return { ok: false, status: 422, error: "Publication non disponible" };
    const requested=new URL(href).pathname;
    const routes=articleRoutes([post]);
    const preview = previewFromPublication(post);
    const locale=requested.startsWith("/fr/")?"fr":requested.startsWith("/pl/")&&routes[post.id]?.pl?"pl":"en";
    const {languageUrl,SITE_ORIGIN}=await import("@/lib/editions/urls");
    const path="/"+publication.kind+"/"+post.id;
    const urls:Record<string,string>={};
    for(const l of ["en","fr",...(routes[post.id]?.pl?["pl"]:[])])urls[l]=SITE_ORIGIN+languageUrl(path,l,routes);
    return {
      ok: true,
      preview: {
        url: urls[locale],urls,
        host: preview.host,
        title: preview.title,
        description: preview.description,
        image: preview.image,
        ghost: false,
        category: preview.category,
        universe: preview.universe,
      },
    };
  }
  const ghostSlug = ghostSlugFromHref(href);
  if (ghostSlug) {
    const page = io.readGhost ? await io.readGhost(ghostSlug) : await (async () => { const found = await getPublicGhost(ghostSlug); return found ? ghostShareText(found) : null; })();
    if (!page) return { ok: false, status: 422, error: "Page non publiée" };
    return { ok: true, preview: { url: `${NOTES_ORIGIN}/g/${ghostSlug}`, host: "Patrick Roziel", title: page.title.slice(0, 180), description: page.description.slice(0, 240), image: "", ghost: true } };
  }
  const page = await fetchHtml(new URL(href), io);
  if (!page) return { ok: false, status: 422, error: "Page inaccessible" };
  const title = metaContent(page.html, "og:title") || decodeEntities(page.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "") || hostLabel(page.url.toString());
  const description = metaContent(page.html, "og:description") || metaContent(page.html, "description");
  const imageRaw = metaContent(page.html, "og:image") || metaContent(page.html, "twitter:image");
  const image = imageRaw ? safeImageSrc(new URL(imageRaw, page.url).toString()) ?? "" : "";
  return { ok: true, preview: { url: page.url.toString(), host: hostLabel(page.url.toString()), title: title.slice(0, 180), description: description.slice(0, 240), image, ghost: false, category: "Lien externe" } };
}
