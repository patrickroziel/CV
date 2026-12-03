import type { Metadata } from "next";
import { CoverMotionPreview } from "@/components/media/CoverMotionPreview";

export const metadata: Metadata = {
  title: "Aperçu des couvertures animées",
  robots: { index: false, follow: false },
};

export default function CoverMotionPreviewPage() {
  return <CoverMotionPreview />;
}
