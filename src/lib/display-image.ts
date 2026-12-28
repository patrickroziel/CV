const MEDIA_HOST = "https://media.patrickroziel.com/";

function fittedWidth(width: number) {
  if (width >= 1400) return 1600;
  if (width >= 1000) return 1200;
  if (width >= 900) return 1080;
  if (width >= 700) return 828;
  return 640;
}

/** Small JPEG from our own server. Full Cloudflare files break iPhone Safari. */
export function displayImageUrl(src: string, width = 1080): string {
  if (!src.startsWith(MEDIA_HOST)) return src;
  return `/api/media/photo?src=${encodeURIComponent(src)}&w=${fittedWidth(width)}`;
}

export function shrinkHostedImages(html: string): string {
  return html.replace(/https:\/\/media\.patrickroziel\.com\/[^"'\\\s>]+/g, (url) => displayImageUrl(url, 1080));
}

// Match the exact variants accepted by /api/media/photo (1080 is already fitted).
export function coverCandidates(src: string, sizes: string) {
  if (!src.startsWith(MEDIA_HOST)) return {};
  const base = encodeURIComponent(src);
  return {
    sizes,
    srcSet: [640, 828, 1080, 1200, 1600]
      .map(width => `/api/media/photo?src=${base}&w=${width} ${width}w`).join(", "),
  };
}

// Keep signed, third-party and non-image URLs unchanged.
export function editorialCover(src: string, width: number) {
  return /^(?:https:\/\/patrickroziel\.com|\/sandbox-media00000000000)?\/api\/editorial\/assets\/[a-f0-9-]{36}\/[^/?#]+\.(?:png|jpe?g)$/i.test(src)
    ? src + "?coverWidth=" + width : src;
}

export function feedCandidates(src: string) {
  const sizes = "(max-width: 640px) calc(100vw - 24px), 760px";
  if (!/\.png$/i.test(src) || editorialCover(src, 828) === src) return coverCandidates(src, sizes);
  return { sizes, srcSet: [640, 828, 1200, 1600].map(w => editorialCover(src, w) + " " + w + "w").join(", ") };
}
