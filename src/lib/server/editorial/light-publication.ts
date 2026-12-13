import { z } from "zod";
import type { LightNote } from "@/lib/types";
import { instagramEmbed } from "@/lib/lights";
import { vimeoCanonical, xPostUrl, youtubeVideoId } from "@/lib/utils";
import { EditorialError } from "./config";

const httpsUrl = z.string().max(400).url().refine(value => {
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password;
}, "Une adresse HTTPS est requise.");

export const lightPublicationSchema = z.object({
  operation: z.enum(["create", "update"]),
  id: z.string().min(1).max(128).regex(/^[\w-]+$/),
  kind: z.enum(["video", "image", "quote", "words", "x", "instagram"]),
  textFr: z.string().trim().max(500).optional(),
  textEn: z.string().trim().max(500).optional(),
  url: httpsUrl.optional(),
  author: z.string().trim().max(160).optional(),
  source: z.string().trim().max(240).optional(),
  sourceUrl: z.union([httpsUrl, z.literal("")]).optional(),
  status: z.enum(["published", "draft"]).optional(),
});

export type LightPublicationInput = z.infer<typeof lightPublicationSchema>;

function mediaUrl(kind: LightNote["kind"], value: string) {
  const url = new URL(value);
  const host = url.hostname.replace(/^(www\.|m\.)/, "");
  if (kind === "image") return value;
  if (kind === "video") {
    if (["youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host)) {
      const id = youtubeVideoId(value);
      if (id && /^[\w-]{11}$/.test(id)) return "https://www.youtube.com/watch?v=" + id;
    } else if (vimeoCanonical(value)) return vimeoCanonical(value)!;
    else if (/\.(mp4|webm|mov)$/i.test(url.pathname) || url.pathname.includes("/video/upload/")) return value;
  }
  if (kind === "x" && ["x.com", "twitter.com", "mobile.twitter.com"].includes(host) && xPostUrl(value)) return xPostUrl(value)!;
  if (kind === "instagram" && host === "instagram.com" && instagramEmbed(value)) return value;
  throw new EditorialError("light_url", "Adresse incompatible avec le format Lights.", 400);
}

export function buildLightPublication(input: LightPublicationInput, before?: LightNote, now = new Date()): LightNote {
  if (input.operation === "update" && !before) throw new EditorialError("not_found", "Publication Lights introuvable.", 404);
  if (before && before.kind !== input.kind) throw new EditorialError("kind_conflict", "Le format de cette publication est différent.", 409);
  const base = input.operation === "update" ? before : undefined;
  const note: LightNote = {
    ...base, id: input.id, kind: input.kind, text: input.textFr ?? base?.text ?? "",
    date: before?.date ?? now.toISOString().slice(0, 10),
    postedAt: before?.postedAt ?? now.toISOString(), ratio: base?.ratio ?? "original",
    visible: input.status ? input.status === "published" : base?.visible ?? false,
    url: input.url ? mediaUrl(input.kind, input.url) : base?.url ?? null,
  };
  if (before && !before.postedAt) delete note.postedAt;
  if (base && input.url && note.url !== base.url) { delete note.thumb; delete note.posterUrl; }
  if (input.textEn !== undefined) {
    if (input.textEn) note.textEn = input.textEn;
    else delete note.textEn;
  }
  if (["quote", "words"].includes(note.kind) ? !note.text : !note.url)
    throw new EditorialError("light_content", "Texte français ou média requis pour ce format.", 400);
  for (const key of ["author", "source", "sourceUrl"] as const) {
    if (input[key] === undefined) continue;
    if (note.kind !== "quote") throw new EditorialError("light_source", "Ces champs sont réservés aux citations.", 400);
    if (input[key]) note[key] = input[key];
    else delete note[key];
  }
  return note;
}
