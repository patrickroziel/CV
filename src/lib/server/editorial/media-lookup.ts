import "server-only";
import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { readJsonBlob, r2Client, r2Config } from "@/lib/server/json-blob";
import { editorialBase, EditorialError, requireScope, type Principal } from "./config";
import { assetPath, readPrivateAsset } from "./private-assets";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type PublicImage = { url: string; mime: string; size: number; name: string; alt?: string; caption?: string; credit?: string; license?: string };
type Ticket = { key?: string; type?: string; size?: number; expiresAt?: number; name?: string };

function publicBase() {
  return (process.env.R2_PUBLIC_URL ?? "https://media.patrickroziel.com").replace(/\/$/, "");
}
function mediaPrefix() {
  return process.env.R2_STORE_PREFIX?.startsWith("patrick-roziel/sandbox/") ? `${process.env.R2_STORE_PREFIX}/media` : "patrick-roziel/social/editorial";
}
async function head(key: string) {
  const config = r2Config();
  if (!config) return null;
  try {
    const result = await r2Client(config).send(new HeadObjectCommand({ Bucket: config.bucket, Key: key }));
    return { size: result.ContentLength ?? 0, mime: result.ContentType ?? "" };
  } catch {
    return null;
  }
}

/** Read a media record after the temporary upload ticket has expired. Never writes. */
export async function getImportedMedia(principal: Principal, rawId: string) {
  requireScope(principal, "editorial:read");
  const id = rawId.trim();
  if (!ID.test(id)) throw new EditorialError("invalid_id", "UUID du média requis.", 400);
  const published = await readJsonBlob<PublicImage>(`editorial-public-image-${id}`);
  if (published?.url) return { found: true, assetId: id, url: published.url, name: published.name ?? "", mime: published.mime ?? "", size: published.size ?? 0, alt: published.alt ?? "", caption: published.caption ?? "", credit: published.credit ?? "", license: published.license ?? "", public: true, permanent: true, source: "public-import" };
  const privateAsset = await readPrivateAsset(id);
  if (privateAsset) return { found: true, assetId: privateAsset.id, url: `${editorialBase()}${assetPath(privateAsset)}`, name: privateAsset.name, mime: privateAsset.mime, size: privateAsset.size, alt: "", caption: "", credit: "", license: "", public: false, permanent: true, source: "private-import" };
  const ticket = await readJsonBlob<Ticket>(`editorial-upload-${id}`);
  if (ticket?.key) {
    const object = await head(ticket.key);
    if (object) return { found: true, assetId: id, url: `${publicBase()}/${ticket.key}`, name: ticket.name ?? "", mime: object.mime || ticket.type || "", size: object.size || ticket.size || 0, alt: "", caption: "", credit: "", license: "", public: true, permanent: true, uploadSessionExpired: (ticket.expiresAt ?? 0) < Date.now(), source: "upload" };
  }
  for (const ext of ["jpg", "jpeg", "png", "webp", "avif", "gif"]) {
    const key = `${mediaPrefix()}/${id}.${ext}`;
    const object = await head(key);
    if (object) return { found: true, assetId: id, url: `${publicBase()}/${key}`, name: `${id}.${ext}`, mime: object.mime, size: object.size, alt: "", caption: "", credit: "", license: "", public: true, permanent: true, source: "object" };
  }
  throw new EditorialError("not_found", "Média introuvable. L’expiration d’une session d’envoi ne supprime pas un fichier déjà copié ; aucun enregistrement public ni privé ne correspond à cet UUID.", 404);
}
