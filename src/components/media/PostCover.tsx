"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import { WorkInProgress } from "@/components/media/WorkInProgress";
import { isHeldMediaUrl } from "@/lib/blob-upload";
import { coverMotionUrl } from "@/lib/cover-motion";
import { isWipCover, visibleCoverUrl } from "@/lib/post-publication";
import type { SocialPost } from "@/lib/types";
import { displayImageUrl, coverCandidates } from "@/lib/display-image";
import { cn } from "@/lib/utils";
import { CoverMotion } from "@/components/media/CoverMotion";

export function PostCover({
  post,
  alt = "",
  className,
  priority = true, feed = false,
}: {
  post: Pick<SocialPost, "coverSource" | "bookCoverUrl" | "coverVideoUrl">;
  alt?: string;
  className?: string;
  priority?: boolean;
  feed?: boolean;
}) {
  const ui = useEditionCopy();
  const frame = cn(
    "relative aspect-[3/2] w-full overflow-hidden bg-black/30 sm:aspect-[16/9] lg:aspect-[16/7]",
    className,
  );
  if (isWipCover(post)) {
    return (
      <div className={frame}>
        <WorkInProgress className="blob-wip--fill" />
      </div>
    );
  }
  const src = visibleCoverUrl(post);
  const motion = coverMotionUrl(post);
  if (!src && !motion) return null;
  if (src && isHeldMediaUrl(src) && !motion) {
    return (
      <div className={frame}>
        <WorkInProgress className="blob-wip--fill" />
      </div>
    );
  }
  return (
    <div className={frame}>
      {motion ? (
        <CoverMotion priority={priority} videoUrl={motion} posterUrl={src && !isHeldMediaUrl(src) ? src : null} alt={ui(alt)} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={displayImageUrl(src!, 1200)}
          alt={ui(alt)}
          {...coverCandidates(src!, feed ? "(max-width: 640px) calc(100vw - 24px), 760px" : "100vw")}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}
