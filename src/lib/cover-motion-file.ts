export type MeasuredVideo = { duration: number; width: number; height: number };

function rejectUnread(video: HTMLVideoElement, reject: (error: Error) => void) {
  video.removeAttribute("src");
  video.load();
  reject(new Error("Cette vidéo ne peut pas être lue par le navigateur. Exporte un MP4 H.264 ou un WebM."));
}

export function measureLocalVideo(file: File): Promise<MeasuredVideo> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () => {
      const result = { duration: video.duration, width: video.videoWidth, height: video.videoHeight };
      URL.revokeObjectURL(url);
      video.removeAttribute("src");
      video.load();
      resolve(result);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      rejectUnread(video, reject);
    };
    video.src = url;
  });
}

export function measureVideoUrl(url: string): Promise<MeasuredVideo> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    const timer = window.setTimeout(() => {
      video.removeAttribute("src");
      video.load();
      reject(new Error("La durée de cette vidéo n’a pas pu être lue."));
    }, 8000);
    video.onloadedmetadata = () => {
      window.clearTimeout(timer);
      resolve({ duration: video.duration, width: video.videoWidth, height: video.videoHeight });
      video.removeAttribute("src");
      video.load();
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      rejectUnread(video, reject);
    };
    video.src = url;
  });
}

/** First frame, drawn locally. Nothing is uploaded until the caller decides. */
export function captureVideoPoster(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const finish = (error?: Error, blob?: Blob) => {
      URL.revokeObjectURL(url);
      video.pause();
      video.removeAttribute("src");
      video.load();
      if (error || !blob) reject(error ?? new Error("L’image fixe n’a pas pu être extraite de la vidéo."));
      else resolve(blob);
    };
    video.onloadeddata = () => {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context || !canvas.width || !canvas.height) {
        finish(new Error("L’image fixe n’a pas pu être extraite de la vidéo."));
        return;
      }
      context.drawImage(video, 0, 0);
      canvas.toBlob((blob) => finish(blob ? undefined : new Error("L’image fixe n’a pas pu être extraite de la vidéo."), blob ?? undefined), "image/jpeg", 0.86);
    };
    video.onerror = () => finish(new Error("Cette vidéo ne peut pas être lue par le navigateur."));
    video.src = url;
  });
}
