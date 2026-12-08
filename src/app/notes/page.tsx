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
      {locale==="en" && <p className="mx-auto mb-4 max-w-[1180px] px-4 text-xs text-zinc-300">English translations are awaiting editorial review. <a className="underline" href="/fr/notes" hrefLang="fr">Read the French originals</a></p>}
      <NotesFeed seedPosts={posts} />
    </main>
  );
}
