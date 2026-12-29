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
  if(process.env.MODULAR_RENDER==="sandbox-v2"&&process.env.VERCEL_ENV==="preview"){
    const approved=isGhostSlug(slug)?await getPublicGhost(slug):null;
    if(!approved?.visible)notFound();
    return <GhostPageView slug={slug} published={approved}/>;
  }
  if (!isGhostSlug(slug) || (!(await getPublicGhost(slug)) && !(await isBackofficeAdmin()))) notFound();
  return <GhostPageView slug={slug} />;
}
