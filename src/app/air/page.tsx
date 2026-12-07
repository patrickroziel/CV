import {editionData} from "@/lib/server/english-data";
import {editionRequest} from "@/lib/server/edition-request";
import { AirFeed } from "@/components/air/AirFeed";
import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
export default async function AirPage() {
  const posts=(await editionData((await editionRequest()).locale)).socialPosts.filter(p=>(p.universe==="air")===true);
  return (
    <main className="no-print relative z-10 min-h-screen pb-20 pt-24 sm:pt-28">
      <AirFeed seedPosts={posts} />
    </main>
  );
}
