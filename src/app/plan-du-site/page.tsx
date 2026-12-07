import Link from "@/components/i18n/EditionLink";
import { editionRequest } from "@/lib/server/edition-request";
import { pageMetadata } from "@/lib/server/share-edition";

export const generateMetadata = () => pageMetadata();
const links = [
  ["/", "Home", "Accueil"],
  ["/notes", "Notes — Essays, music and reflections", "Notes — Réflexions et créations"],
  ["/air", "Scope — Stories and analysis", "Scope — Récits, analyses et décryptages"],
  ["/work", "Work — Video editing and motion design", "Work — Portfolio de montage vidéo et motion design"],
  ["/lights", "Lights — A visual journal", "Lights — Journal visuel"],
  ["/projets", "Projects — Selected work", "Projets — Galerie de réalisations"],
  ["/sitemap.xml", "XML sitemap", "Sitemap XML"],
];
export default async function SiteMapPage() {
  const { locale } = await editionRequest();
  return <main className="no-print relative z-10 min-h-screen pb-20 pt-24 sm:pt-28">
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-zinc-50 sm:text-4xl">{locale === "en" ? "Site map" : "Plan du site"}</h1>
      <ul className="mt-10 space-y-3">{links.map(([href,en,fr]) => <li key={href}>
        <Link href={href} className="text-zinc-200 transition hover:text-teal-300 hover:underline">{locale === "en" ? en : fr}</Link>
      </li>)}</ul>
    </div>
  </main>;
}
