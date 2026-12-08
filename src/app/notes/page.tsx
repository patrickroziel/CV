import {editionData} from "@/lib/server/english-data";
import {editionRequest} from "@/lib/server/edition-request";
import { NotesFeed } from "@/components/notes/NotesFeed";
import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
export default async function NotesPage() {
  const {locale}=await editionRequest();
  const posts=(await editionData(locale)).socialPosts.filter(p=>(p.universe==="air")===false);
  return (
    <main className="no-print relative z-10 min-h-screen pb-20 pt-24 sm:pt-28">
      <NotesFeed seedPosts={posts} />
    </main>
  );
}
