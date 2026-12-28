import { headers } from "next/headers";
import { LightsFeed } from "@/components/lights/LightsFeed";
import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
import { editionRequest } from "@/lib/server/edition-request";
import { readFile } from "node:fs/promises";
export default async function LightsPage() {
  const {locale}=await editionRequest();
  const projection = process.env.MODULAR_RENDER==="sandbox-v2" && !(await headers()).has("x-shadow-control")
    ? JSON.parse(await readFile(process.cwd()+"/.shadow/lights-"+locale+".json","utf8"))
    : undefined;
  return (
    <main className="no-print relative z-10 min-h-screen pb-24 pt-24 sm:pt-28">
      <LightsFeed projection={projection} />
    </main>
  );
}
