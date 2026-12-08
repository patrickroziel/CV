import { LightsFeed } from "@/components/lights/LightsFeed";
import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
export default function LightsPage() {
  return (
    <main className="no-print relative z-10 min-h-screen pb-24 pt-24 sm:pt-28">
      <LightsFeed />
    </main>
  );
}
