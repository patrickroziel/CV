import { feedPreview } from "@/lib/server/feed-preview";
import {editionData} from "@/lib/server/english-data";
import {editionRequest} from "@/lib/server/edition-request";
import { NotesFeed } from "@/components/notes/NotesFeed";
import { NOTES_CATEGORIES, type NotesCategory } from "@/lib/post-taxonomy";
import phrases from "@/i18n/interface-en.json";
import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
function categoryFromQuery(value: string | string[] | undefined): NotesCategory {
  const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const query = normalize(Array.isArray(value) ? value[0] ?? "" : value ?? "");
  return NOTES_CATEGORIES.find(category => [category, phrases[category]].some(label => normalize(label) === query)) ?? "Réflexion humaine";
}
export default async function NotesPage({ searchParams }: { searchParams?: Promise<{ category?: string | string[] }> }) {
  const {locale}=await editionRequest();
  const initialCategory = categoryFromQuery((await searchParams)?.category);
  const posts=(await editionData(locale)).socialPosts.filter(p=>(p.universe==="air")===false);
  return (
    <main className="no-print relative z-10 min-h-screen pb-20 pt-24 sm:pt-28">
      <NotesFeed key={initialCategory} seedPosts={posts.map(post => feedPreview(post, locale))} initialCategory={initialCategory} />
    </main>
  );
}
