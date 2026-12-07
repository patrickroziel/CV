import { NotesFeed } from "@/components/notes/NotesFeed";
import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
export default async function NotesPage() {
  return (
    <main className="no-print relative z-10 min-h-screen pb-20 pt-24 sm:pt-28">
      <NotesFeed />
    </main>
  );
}
