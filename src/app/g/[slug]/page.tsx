import { isBackofficeAdmin } from "@/lib/server/backoffice-auth";
import { notFound } from "next/navigation";
import { GhostPageView } from "@/components/ghost/GhostPageView";
import { isGhostSlug } from "@/lib/ghost-pages";
import { getPublicGhost } from "@/lib/server/ghost-pages";

export const runtime = "nodejs";
export const revalidate = 300;

type GhostParams = { params: Promise<{ slug: string }> };

import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
export default async function GhostRoute({ params }: GhostParams) {
  const { slug } = await params;
  if (!isGhostSlug(slug) || (!(await getPublicGhost(slug)) && !(await isBackofficeAdmin()))) notFound();
  return <GhostPageView slug={slug} />;
}
