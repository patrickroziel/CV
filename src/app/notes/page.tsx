import {spanishPreview} from "@/lib/stored-spanish";
import { notesLabel } from "@/lib/notes-label";
import { approvedPolish } from "@/lib/server/memoir-pl";
import { feedPreview } from "@/lib/server/feed-preview";
import {editionData} from "@/lib/server/english-data";
import {editionRequest} from "@/lib/server/edition-request";
import { NotesFeed } from "@/components/notes/NotesFeed";
import { NOTES_CATEGORIES, type NotesCategory } from "@/lib/post-taxonomy";
import phrases from "@/i18n/interface-en.json";
import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
function categoryFromQuery(value: string | string[] | undefined): NotesCategory {
  const normalize = (text: string) => text.replace(/[łŁ]/g, "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const query = normalize(Array.isArray(value) ? value[0] ?? "" : value ?? "");
  if (["book","memoir","memoire","memoires","recit de vie","recits de vie","wspomnienia","la matiere d une vie","the substance of a life","materia zycia"].includes(query)) return "Livre";
  if (["reflexions humaines","refleksje o czlowieku"].includes(query)) return "Réflexion humaine";
  return NOTES_CATEGORIES.find(category => [category, phrases[category], notesLabel(category,"pl"), notesLabel(category,"fr"), notesLabel(category,"en-US")].some(label => normalize(label) === query)) ?? "Livre";
}
export default async function NotesPage({ searchParams }: { searchParams?: Promise<{ category?: string | string[] }> }) {
  const {locale,language}=await editionRequest();
  const initialCategory = categoryFromQuery((await searchParams)?.category);
  const posts=(await editionData(locale)).socialPosts.filter(p=>(p.universe==="air")===false);
  const previews = await Promise.all(posts.map(async post => {
    if (language === "pl" && post.category === "Livre") {
      const edition = await approvedPolish(post);
      if (edition) {
        const { title, subtitle, description } = edition.post;
        const pl = (field: typeof title | undefined) => typeof field === "object" ? field?.pl : undefined;
        return feedPreview({ ...post, title: pl(title) || post.title,
          subtitle: pl(subtitle) || post.subtitle, description: pl(description) || post.description }, locale);
      }
    }
    return feedPreview(language==="es"?spanishPreview(post):post, locale, language);
  }));
  return (
    <main className="no-print relative z-10 min-h-screen pb-20 pt-24 sm:pt-28">
      <NotesFeed key={initialCategory} seedPosts={previews} initialCategory={initialCategory} />
    </main>
  );
}
