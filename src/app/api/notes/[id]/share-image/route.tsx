import sharp from "sharp";
import {cardFor} from "@/lib/server/share-edition";
import {cardResponse} from "@/lib/og/edition-card";
import {canonicalSiteLanguage} from "@/lib/site-translation";
import { getNoteSharePhoto, getNoteShareText, getPublicNote } from "@/lib/server/notes-sharing";
import { requestedShareLanguage, translateShareText } from "@/lib/server/share-locale";
import { getL } from "@/lib/i18n-content";
import { stripHtml } from "@/lib/sanitize-html";
import { renderShareImage } from "@/lib/og/share-card";

export const runtime = "nodejs";
export const revalidate = 21600;

async function loadPhoto(url: string) {
  const candidates = [url];
  if (url.includes("/maxresdefault.jpg")) {
    candidates.push(url.replace("/maxresdefault.jpg", "/hqdefault.jpg"));
  }
  for (const candidate of candidates) {
    try {
      const response = await fetch(candidate, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
        headers: { "User-Agent": "patrickroziel-share-preview" },
      });
      if (!response.ok) continue;
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.byteLength < 8000) continue;
      return bytes;
    } catch {
      continue;
    }
  }
  return null;
}

async function coverJpeg(url: string, width: number, height: number) {
  const bytes = await loadPhoto(url);
  if (!bytes) return null;
  try {
    return await sharp(bytes)
      .rotate()
      .resize(width, height, { fit: "cover", position: "attention" })
      .jpeg({ quality: 80 })
      .toBuffer();
  } catch {
    return null;
  }
}

/** 1200×630, or 1080×1920 for a story. Cover stays in the background. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const post = await getPublicNote(id);
  if (!post) return new Response("Publication indisponible", { status: 404 });

  const query = new URL(request.url).searchParams;
  const selected = canonicalSiteLanguage(query.get("lang")) || "en-US";
  if(selected==="en-US" || selected==="fr"){
    const locale=selected==="fr"?"fr":"en";
    const card=await cardFor("/"+(post.universe==="air"?"air":"notes")+"/"+id,locale);
    if(!card)return new Response(null,{status:404});
    return cardResponse(card,locale,query.get("format")==="story");
  }
  const french = getNoteShareText(post);
  const requestUrl = new URL(request.url);
  const story = requestUrl.searchParams.get("format") === "story";
  const width = story ? 1080 : 1200;
  const height = story ? 1920 : 630;
  const lang = requestedShareLanguage(requestUrl.searchParams.get("lang"));
  const translated = await translateShareText(french.title, french.subtitle || " ", lang);
  const title = translated.title;
  let complete = translated.complete;
  const subtitle = french.subtitle ? translated.description.trim() : "";
  const episodeNumber = post.universe === "air" ? post.episode?.trim() : "";
  const episodeLabel = episodeNumber ? await translateShareText("Épisode", " ", lang) : null;
  complete = complete && (episodeLabel?.complete ?? true);
  const episode = episodeNumber ? `${episodeLabel?.title ?? "Épisode"} ${episodeNumber.replace(/^épisode\s+/i, "")}` : "";
  const leadRaw = post.universe === "air"
    ? stripHtml(getL(post.articleSubtitle, "fr")).replace(/\s+/g, " ").trim().slice(0, 180)
    : "";
  const leadTranslation = leadRaw ? await translateShareText(leadRaw, " ", lang) : null;
  const lead = leadTranslation?.title ?? "";
  complete = complete && (leadTranslation?.complete ?? true);
  const second = post.universe === "air" ? lead : subtitle;
  let photoSrc: string | null = null;
  const photo = getNoteSharePhoto(post);
  if (photo) {
    const jpeg = await coverJpeg(photo, width, height);
    if (jpeg) photoSrc = `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  }

  const rendered = await renderShareImage({ title, subtitle: second, kicker: episode, width, height, photo: photoSrc });
  const png = Buffer.from(await rendered.arrayBuffer());
  const jpeg = await sharp(png).jpeg({ quality: 78, mozjpeg: true }).toBuffer();
  return new Response(jpeg, {
    headers: {
      "Content-Type": "image/jpeg",
      // Never retain an untranslated fallback as the localized card for hours.
      "Cache-Control": complete ? "public, max-age=3600, s-maxage=21600, stale-while-revalidate=604800" : "private, no-store",
      "CDN-Cache-Control": complete ? "public, s-maxage=21600, stale-while-revalidate=604800" : "no-store",
      "Content-Language": lang || "fr",
      "X-Share-Translation": complete ? "complete" : "fallback",
      "X-Share-Rendered-Title": encodeURIComponent(title),
      "X-Share-Rendered-Subtitle": encodeURIComponent(second),
    },
  });
}
