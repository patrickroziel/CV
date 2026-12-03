import { InternalPublicationCard } from "@/components/shared/InternalPublicationCard";
import type { SocialPost } from "@/lib/types";

const scope = {
  id: "147fbf0c-69d4-431c-bec9-9e72657eff86",
  universe: "air",
  title: "Je voulais retravailler, j’ai fini par ne plus vivre",
  subtitle: "La France, pays de la désillusion !",
  articleSubtitle: "En cherchant à retrouver ma place dans le monde du travail, j’ai progressivement perdu celle que j’occupais dans ma propre vie.",
  description: "Mon expérience des prescriptions psychiatriques, de leurs effets indésirables et des difficultés à faire entendre mes alertes.",
  category: "Parcours",
  episode: "4",
  visible: true,
  bookCoverUrl: "https://patrickroziel.com/api/editorial/assets/94687017-6e11-4df6-aec4-242797729056/medicaments-en-boucle.png",
  coverSource: "cloudflare",
} as unknown as SocialPost;

const sixWeeks = {
  id: "a72662ce-bb0e-4e8d-a5a7-e38b3f84dd72",
  universe: "notes",
  title: "Six semaines sans avoir peur",
  subtitle: "Quand l’épuisement psychologique finit par relativiser jusqu’à sa propre santé.",
  description: "Quand l’épuisement psychologique finit par relativiser jusqu’à sa propre santé.",
  category: "Réflexion humaine",
  visible: true,
  bookCoverUrl: "https://patrickroziel.com/api/editorial/assets/77c970ce-e0df-4848-a167-f0581365db92/A948D497-DA8D-4061-AD40-8A8F74169D6E.jpeg",
  coverSource: "cloudflare",
} as unknown as SocialPost;

const notDrinking = {
  id: "bc9127c0-6e8f-42b9-a45d-b14a7c3c0e18",
  universe: "notes",
  title: "Tu ne bois pas ? Tu es malade ?",
  subtitle: "Quand la convivialité devient une obligation et la prudence un défaut de sociabilité.",
  description: "Quand la convivialité devient une obligation et la prudence un défaut de sociabilité.",
  category: "Réflexion humaine",
  visible: true,
  bookCoverUrl: "https://patrickroziel.com/api/editorial/assets/e3e3f974-0b72-4d12-a9e8-ae4aeca54fc0/tu-ne-bois-pas-couverture-1200x630.jpg",
  coverSource: "cloudflare",
} as unknown as SocialPost;

const withoutCover = { ...sixWeeks, bookCoverUrl: null };

export function ReferenceCardCanvas({ device }: { device: "phone" | "tablet" }) {
  return (
    <main className={`mx-auto min-h-screen space-y-3 px-3 py-5 ${device === "phone" ? "max-w-[390px]" : "max-w-[768px]"}`}>
      <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-50/70">Références de l’article · Notes et Scope</p>
      <InternalPublicationCard post={scope} />
      <InternalPublicationCard post={sixWeeks} />
      <InternalPublicationCard post={notDrinking} />
      <p className="px-1 pt-3 text-[10px] uppercase tracking-wide text-white/55">Test sans miniature</p>
      <InternalPublicationCard post={withoutCover} />
    </main>
  );
}

export default function EditorialCardDesignPreview() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-8 px-5 py-16">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-[0.18em] opacity-70">Notes · maquette de vérification</p>
        <h1 className="text-3xl font-semibold">Cartes d’aperçu éditoriales</h1>
        <p className="max-w-prose text-sm opacity-75">Trois publications réellement citées dans « Everyone’s at It - Lily Allen ». Les titres, descriptions, catégories, destinations et couvertures reprennent leurs métadonnées publiques.</p>
      </header>

      <section className="space-y-4 rounded-[1.4rem] border border-cyan-100/15 bg-cyan-950/45 p-4 shadow-xl sm:p-5">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-50/70">Références de l’article · Notes et Scope</p>
        <InternalPublicationCard post={scope} />
        <InternalPublicationCard post={sixWeeks} />
        <InternalPublicationCard post={notDrinking} />
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-medium opacity-70">Aperçu compact · iPhone (viewport 390 px)</h2>
        <iframe
          title="Aperçu des cartes à la largeur d’un iPhone"
          src="/notes/card-preview/phone"
          width="390"
          height="800"
          className="max-w-full rounded-[1.6rem] border border-white/20 bg-black shadow-2xl"
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-medium opacity-70">Aperçu compact · iPad (viewport 768 px)</h2>
        <iframe
          title="Aperçu des cartes à la largeur d’un iPad"
          src="/notes/card-preview/tablet"
          width="768"
          height="850"
          className="max-w-full rounded-[1.6rem] border border-white/20 bg-black shadow-2xl"
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium opacity-70">Test de repli · publication interne sans couverture</h2>
        <InternalPublicationCard post={withoutCover} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium opacity-70">Lien externe · sans miniature</h2>
        <div className="rich-html">
          <blockquote className="rich-link-card">
            <a href="https://clashmusic.com/news/amie-blus-new-single-trees-for-the-woods-is-majestic/">
              <span className="rich-link-card-copy">
                <span className="rich-link-card-eyebrow"><span className="rich-link-card-host">CLASH</span><span className="rich-link-card-category">Lien externe</span></span>
                <span className="rich-link-card-title">Amie Blu’s New Single ‘Trees for the Woods’ Is Majestic</span>
                <span className="rich-link-card-action">Lire la publication</span>
              </span>
            </a>
          </blockquote>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium opacity-70">Lien externe · miniature issue de métadonnées existantes</h2>
        <div className="rich-html">
          <blockquote className="rich-link-card">
            <a href="https://www.clashmusic.com/news/amie-blus-new-single-trees-for-the-woods-is-majestic/">
              <img className="rich-link-card-img" src="https://www.clashmusic.com/wp-content/uploads/2026/05/Amie-Blu.jpeg" alt="" />
              <span className="rich-link-card-copy">
                <span className="rich-link-card-eyebrow"><span className="rich-link-card-host">clashmusic.com</span><span className="rich-link-card-category">Lien externe</span></span>
                <span className="rich-link-card-title">Amie Blu’s New Single ‘Trees for the Woods’ Is Majestic</span>
                <span className="rich-link-card-desc">Amie Blu returns with beautiful new single ‘trees for the woods’. CLASH has been a fan of Amie’s work ever since her debut EP ‘5 For U’ in 2022.</span>
                <span className="rich-link-card-action">Lire la publication</span>
              </span>
            </a>
          </blockquote>
        </div>
      </section>
    </main>
  );
}
