import type { SocialPostCoverSource } from "@/lib/types";

/** A cover loop is a short file, not a film. Twelve megabytes is the hard ceiling. */
export const COVER_VIDEO_MAX_BYTES = 12 * 1024 * 1024;
export const COVER_VIDEO_MIN_SECONDS = 5;
export const COVER_VIDEO_MAX_SECONDS = 12;
/** How many animated covers may decode at once in a feed. */
export const COVER_MOTION_MAX_PLAYING = 2;

const VIDEO_PATH = /\.(mp4|webm|mov|m4v|ogv)$/i;

export function isVideoFileUrl(value: string): boolean {
  try {
    return VIDEO_PATH.test(new URL(value, "https://patrickroziel.com").pathname);
  } catch {
    return false;
  }
}

/** Public MP4 or WebM already stored on the existing media domain. */
export function isCoverVideoUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim() || value.length > 2048) return false;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    if (host !== "media.patrickroziel.com" && !host.endsWith(".r2.dev")) return false;
    return /\.(mp4|webm)$/i.test(url.pathname);
  } catch {
    return false;
  }
}

export function coverMotionUrl(post: {
  coverSource?: SocialPostCoverSource | null;
  coverVideoUrl?: string | null;
}): string | null {
  if (post.coverSource === "wip") return null;
  return isCoverVideoUrl(post.coverVideoUrl) ? post.coverVideoUrl.trim() : null;
}

export type CoverVideoInspection = {
  name: string;
  type: string;
  size: number;
  duration?: number | null;
  width?: number | null;
  height?: number | null;
  /** Result of a real canPlayType probe. Unknown when no browser is available. */
  webmSupport?: "yes" | "maybe" | "no" | "unknown";
};

function seconds(value: number) {
  return value.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
}

/** Explains why a file cannot be a cover, or a non-blocking notice. No server work. */
export function inspectCoverVideo(input: CoverVideoInspection): { error: string | null; notice: string | null } {
  const name = input.name.toLowerCase();
  const type = input.type.toLowerCase();
  const mp4 = type === "video/mp4" || name.endsWith(".mp4");
  const webm = type === "video/webm" || name.endsWith(".webm");
  const mov = type === "video/quicktime" || name.endsWith(".mov");
  if (mov) {
    return {
      error: "Les fichiers MOV ne sont pas acceptés comme couverture. Safari les lit parfois, mais les autres navigateurs non. Exporte un MP4 H.264.",
      notice: null,
    };
  }
  if (!mp4 && !webm) {
    return {
      error: "Format refusé. Une couverture animée doit être un MP4 H.264 ou, en complément, un WebM.",
      notice: null,
    };
  }
  if (!Number.isFinite(input.size) || input.size <= 0) {
    return { error: "Ce fichier vidéo est vide.", notice: null };
  }
  if (input.size > COVER_VIDEO_MAX_BYTES) {
    const weight = (input.size / (1024 * 1024)).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    return {
      error: `Vidéo trop lourde pour une couverture (${weight} Mo). La limite est 12 Mo, pour rester raisonnable sur un téléphone. Un MP4 H.264 de 6 à 10 secondes, en 720p ou 1080p, suffit en général.`,
      notice: null,
    };
  }
  if (input.duration == null || !Number.isFinite(input.duration) || input.duration <= 0) {
    return { error: "La durée de cette vidéo n’a pas pu être lue. Vérifie que le fichier n’est pas endommagé.", notice: null };
  }
  if (input.duration < COVER_VIDEO_MIN_SECONDS || input.duration > COVER_VIDEO_MAX_SECONDS) {
    return {
      error: `Cette vidéo dure ${seconds(input.duration)} s. Une couverture animée doit durer entre 6 et 10 secondes (tolérance de 5 à 12 secondes), afin de rester une image vivante et non un film.`,
      notice: null,
    };
  }
  const width = input.width ?? 0;
  const height = input.height ?? 0;
  if (width < 320 || height < 180) {
    return {
      error: `Image trop petite (${width || "?"}×${height || "?"} px). Le minimum accepté est 320×180. Pour une couverture nette, exporte plutôt en 1280×720 ou plus.`,
      notice: null,
    };
  }
  const notices: string[] = [];
  if (webm && !mp4) {
    if (input.webmSupport === "no") {
      notices.push("Ce navigateur ne décode pas le WebM. La photo fixe restera affichée. Un MP4 H.264 sera lu plus largement.");
    } else if (input.webmSupport === "yes" || input.webmSupport === "maybe") {
      notices.push("Ce navigateur peut lire ce WebM. Un MP4 H.264 reste le plus compatible si la couverture doit aussi s’animer ailleurs.");
    } else {
      notices.push("Le WebM VP8 ou VP9 est accepté, y compris par Safari depuis iOS et iPadOS 17.4. Un navigateur qui ne le décode pas affiche la photo fixe. Un MP4 H.264 reste le plus largement compatible.");
    }
  }
  if (input.duration < 6 || input.duration > 10) {
    notices.push(`La durée visée est 6 à 10 secondes. Celle-ci (${seconds(input.duration)} s) reste dans la tolérance et sera acceptée.`);
  }
  if (width > 1920) {
    notices.push("Cette vidéo dépasse 1920 px de large. Elle peut être utilisée, mais un export en 1280 ou 1920 px pèse moins sur un téléphone.");
  } else if (width < 1280) {
    notices.push(`La largeur est de ${width} px. 1280 px ou plus gardera une meilleure netteté sur un grand écran.`);
  }
  return { error: null, notice: notices.length ? notices.join(" ") : null };
}

type Slot = { release: () => void };
const playing = new Set<number>();
const waiters = new Set<() => void>();
let slotSeq = 0;

export function acquireCoverSlot(): Slot | null {
  if (playing.size >= COVER_MOTION_MAX_PLAYING) return null;
  const id = ++slotSeq;
  playing.add(id);
  return {
    release() {
      if (!playing.delete(id)) return;
      for (const waiter of waiters) waiter();
    },
  };
}

export function subscribeCoverSlots(listener: () => void) {
  waiters.add(listener);
  return () => { waiters.delete(listener); };
}

export function resetCoverSlots() {
  playing.clear();
  waiters.clear();
}

/** Asks the current browser. Empty canPlayType means it cannot decode that type. */
export function webmPlaybackSupport(): "yes" | "maybe" | "no" | "unknown" {
  if (typeof document === "undefined") return "unknown";
  const video = document.createElement("video");
  if (typeof video.canPlayType !== "function") return "unknown";
  const answers = [
    video.canPlayType('video/webm; codecs="vp9"'),
    video.canPlayType('video/webm; codecs="vp8"'),
    video.canPlayType("video/webm"),
  ];
  if (answers.some((answer) => answer === "probably")) return "yes";
  if (answers.some((answer) => answer === "maybe")) return "maybe";
  return "no";
}

export function browserCanPlayCover(url: string): boolean {
  if (typeof document === "undefined") return true;
  const video = document.createElement("video");
  if (typeof video.canPlayType !== "function") return true;
  if (/\.webm(\?|#|$)/i.test(url)) return webmPlaybackSupport() !== "no";
  const mp4 = video.canPlayType('video/mp4; codecs="avc1.42E01E"') || video.canPlayType("video/mp4");
  return mp4 !== "";
}

/** Whether an imported file can become a public looping cover. Null means it is not a cover file. */
export function coverVideoImportPlan(input: { name: string; mime: string; size: number }): { extension: "mp4" | "webm"; contentType: "video/mp4" | "video/webm" } | { refused: string } | null {
  const name = input.name.toLowerCase();
  const mime = input.mime.toLowerCase().split(";")[0]?.trim() ?? "";
  const fromName = name.endsWith(".webm") ? "webm" : name.endsWith(".mp4") ? "mp4" : "";
  const fromMime = mime === "video/webm" ? "webm" : mime === "video/mp4" ? "mp4" : "";
  const extension = (fromName || fromMime) as "mp4" | "webm" | "";
  if (!extension) return null;
  if (fromName && fromMime && fromName !== fromMime) return { refused: "L’extension et le type du fichier ne correspondent pas." };
  if (!Number.isFinite(input.size) || input.size <= 0) return { refused: "Ce fichier vidéo est vide." };
  if (input.size > COVER_VIDEO_MAX_BYTES) return { refused: "Cette vidéo dépasse 12 Mo. Une couverture animée doit rester sous cette limite pour être lue depuis media.patrickroziel.com." };
  return { extension, contentType: extension === "mp4" ? "video/mp4" : "video/webm" };
}

export function coverVideoHeaderMatches(bytes: Uint8Array, extension: "mp4" | "webm") {
  if (extension === "webm") return bytes.length > 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  return bytes.length >= 12 && String.fromCharCode(bytes[4] ?? 0, bytes[5] ?? 0, bytes[6] ?? 0, bytes[7] ?? 0) === "ftyp";
}
