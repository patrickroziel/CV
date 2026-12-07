import { AirFeed } from "@/components/air/AirFeed";
import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
export default async function AirPage() {
  return (
    <main className="no-print relative z-10 min-h-screen pb-20 pt-24 sm:pt-28">
      <AirFeed />
    </main>
  );
}
