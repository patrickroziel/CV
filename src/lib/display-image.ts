import stagingImages from "./staging-public-images.json";

const MEDIA_HOST = "https://media.patrickroziel.com/";
const PUBLIC_SOCIAL_PREFIX = MEDIA_HOST + "patrick-roziel/social/";
const files = new Set(stagingImages);

function fittedWidth(width: number) {
  if (width >= 1400) return 1600;
  if (width >= 1000) return 1200;
  if (width >= 900) return 1080;
  if (width >= 700) return 828;
  return 640;
}

export function stagingImagePath(src: string, width = 1080): string | null {
  if (!src.startsWith(PUBLIC_SOCIAL_PREFIX)) return null;
  let name: string;
  try { name = decodeURIComponent(src.slice(PUBLIC_SOCIAL_PREFIX.length)); }
  catch { return null; }
  if (!/^[a-zA-Z0-9._-]+\.(?:jpe?g|png)$/i.test(name) || name.includes("..") || !files.has(name)) return null;
  return `/_preview-media/v1/${name}/${fittedWidth(width)}.jpg`;
}

/** Staging uses pre-rendered JPEGs; unprepared public URLs remain unchanged. */
export function displayImageUrl(src: string, width = 1080): string {
  return stagingImagePath(src, width) ?? src;
}

export function shrinkHostedImages(html: string): string {
  return html.replace(/https:\/\/media\.patrickroziel\.com\/[^"'\\\s>]+/g, (url) => displayImageUrl(url, 1080));
}
