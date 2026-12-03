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

function ArticleExcerpt() {
  return (
    <article className="mx-auto w-full max-w-[46rem] rounded-[1.4rem] border border-white/10 bg-slate-950/30 px-4 py-6 shadow-xl backdrop-blur-md sm:px-8 sm:py-9">
      <header className="mb-8 space-y-3">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-cyan-100/65">Notes · Musique</p>
        <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">Everyone’s at It - Lily Allen</h1>
        <p className="text-base leading-relaxed text-white/70 sm:text-lg">La vertu sur ordonnance</p>
        <p className="text-xs text-white/45">Extrait de revue · les trois cartes apparaissent à la place de leurs anciens encadrés.</p>
      </header>

      <div className="min-w-0 space-y-5">
        <div className="rich-html article-ink notes-force-white">
          <p>Tout le monde condamne les drogues. Mais dès qu’un médecin signe une ordonnance, certains semblent oublier qu’une substance peut aussi modifier notre état physique ou mental.</p>
          <p>C’est précisément le genre de contradiction que Lily Allen adore mettre en musique.</p>
          <h2>Une hypocrisie parfaitement légale</h2>
          <p>Lily Allen ne choisit pas de dénoncer une catégorie particulière de consommateurs. Elle évoque aussi bien les responsables politiques que les adolescents, les adultes qui dissimulent leurs habitudes et ceux qui prennent des médicaments.</p>
          <p>Le titre lui-même, que l’on pourrait traduire dans ce contexte par « Tout le monde en prend », donne le ton. Ce n’est pas une statistique, mais une provocation destinée à remettre en question le discours de ceux qui prétendent que le problème ne concerne que les autres.</p>
        </div>
        <div className="editorial-preview-slot min-w-0"><InternalPublicationCard post={notDrinking} /></div>
        <div className="rich-html article-ink notes-force-white">
          <p>Dans le deuxième couplet, elle imagine notamment une adolescente dépressive à laquelle on envisage de donner du Prozac, alors que sa consommation de crack échappe à son entourage. Le rapprochement est volontairement brutal : les adultes pensent avoir identifié le problème et sa solution, sans nécessairement savoir ce que vit réellement cette jeune fille.</p>
          <h2>Derrière les bonnes consciences</h2>
          <p>Ce qui m’intéresse particulièrement, c’est la réflexion plus large que cette chanson provoque.</p>
          <p>Nous vivons dans une société où l’on valorise volontiers le naturel, la maîtrise de soi et l’équilibre personnel. Pourtant, combien de personnes ont recours à des substances pour supporter une douleur, trouver le sommeil, gérer leur anxiété ou simplement traverser une journée difficile ?</p>
          <p>Ce qui me dérange davantage, c’est la facilité avec laquelle nous transformons parfois ces différences en jugements moraux sur les personnes.</p>
        </div>
        <div className="editorial-preview-slot min-w-0"><InternalPublicationCard post={scope} /></div>
        <div className="rich-html article-ink notes-force-white">
          <p>Pourquoi sommes-nous parfois si pressés de condamner une consommation sans nous interroger sur la souffrance, la pression sociale ou le besoin de soulagement qui peuvent l’accompagner ?</p>
          <h2>Le vrai problème n’est peut-être pas dans la boîte</h2>
          <p>Ce que je retiens surtout de cette chanson, ce n’est pas une invitation à banaliser la consommation de substances, mais à regarder les contradictions de nos jugements.</p>
        </div>
        <div className="editorial-preview-slot min-w-0"><InternalPublicationCard post={sixWeeks} /></div>
        <div className="rich-html article-ink notes-force-white">
          <p>Nous avons parfois beaucoup de facilité à condamner les moyens auxquels les autres ont recours pour supporter leur existence, tout en trouvant des justifications parfaitement raisonnables aux nôtres.</p>
          <p>Et je crois que Lily Allen a compris quelque chose d’essentiel : il est parfois plus efficace de dénoncer une hypocrisie en la chantant sur une mélodie entraînante qu’en donnant une leçon de morale.</p>
        </div>
      </div>
    </article>
  );
}

export function ReferenceCardCanvas({ device }: { device: "phone" | "tablet" }) {
  return (
    <main className={`mx-auto min-h-screen space-y-5 px-3 py-5 ${device === "phone" ? "max-w-[390px]" : "max-w-[768px]"}`}>
      <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-50/70">Prévisualisation · {device === "phone" ? "iPhone" : "iPad"}</p>
      <ArticleExcerpt />
    </main>
  );
}

export default function EditorialCardDesignPreview() {
  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
      <header className="mx-auto max-w-[46rem] space-y-2">
        <p className="text-xs uppercase tracking-[0.18em] opacity-70">Notes · préproduction</p>
        <h1 className="text-2xl font-semibold sm:text-3xl">Les cartes dans l’article</h1>
        <p className="text-sm leading-relaxed opacity-75">Voici un extrait de « Everyone’s at It - Lily Allen », avec les trois références replacées dans le fil de lecture. Les textes voisins reprennent la publication ; les cartes utilisent les métadonnées et couvertures publiques des articles liés. Cette page de revue ne modifie aucun contenu.</p>
      </header>

      <ArticleExcerpt />

      <section className="mx-auto flex max-w-[48rem] flex-col gap-8">
        <div className="space-y-3">
          <h2 className="text-sm font-medium opacity-70">Largeur iPhone · 390 px</h2>
          <iframe title="Extrait de l’article à la largeur d’un iPhone" src="/notes/card-preview/phone" width="390" height="780" className="max-w-full self-start rounded-[1.6rem] border border-white/20 bg-black shadow-2xl" />
        </div>
        <div className="space-y-3">
          <h2 className="text-sm font-medium opacity-70">Largeur iPad · 768 px</h2>
          <iframe title="Extrait de l’article à la largeur d’un iPad" src="/notes/card-preview/tablet" width="768" height="780" className="max-w-full self-start rounded-[1.6rem] border border-white/20 bg-black shadow-2xl" />
        </div>
      </section>

      <section className="mx-auto max-w-[46rem] space-y-3 border-t border-white/10 pt-6">
        <h2 className="text-sm font-medium opacity-70">Contrôle de repli · article sans couverture</h2>
        <InternalPublicationCard post={withoutCover} />
        <p className="pt-4 text-sm opacity-60">Le jeu de données éditorial de production n’est pas présent dans le déploiement isolé ; c’est pourquoi la page réelle de l’article n’y est pas disponible. Cet extrait de revue utilise uniquement les informations publiques nécessaires pour vérifier le rendu des cartes.</p>
      </section>

      <section className="mx-auto max-w-[46rem] space-y-4 border-t border-white/10 pt-6">
        <h2 className="text-sm font-medium opacity-70">Contrôle des métadonnées de liens externes</h2>
        <blockquote className="rich-link-card">
          <a href="https://clashmusic.com/news/amie-blus-new-single-trees-for-the-woods-is-majestic/">
            <span className="rich-link-card-copy">
              <span className="rich-link-card-eyebrow"><span className="rich-link-card-host">CLASH</span><span className="rich-link-card-category">Lien externe</span></span>
              <span className="rich-link-card-title">Amie Blu’s New Single ‘Trees for the Woods’ Is Majestic</span>
              <span className="rich-link-card-action">Lire la publication</span>
            </span>
          </a>
        </blockquote>
        <blockquote className="rich-link-card">
          <a href="https://www.clashmusic.com/news/amie-blus-new-single-trees-for-the-woods-is-majestic/">
            <img className="rich-link-card-img" src="https://www.clashmusic.com/wp-content/uploads/2026/05/Amie-Blu.jpeg" alt="" />
            <span className="rich-link-card-copy">
              <span className="rich-link-card-eyebrow"><span className="rich-link-card-host">clashmusic.com</span><span className="rich-link-card-category">Lien externe</span></span>
              <span className="rich-link-card-title">Amie Blu’s New Single ‘Trees for the Woods’ Is Majestic</span>
              <span className="rich-link-card-desc">Amie Blu returns with beautiful new single ‘trees for the woods’. CLASH has been a fan of her work ever since her debut EP ‘5 For U’ in 2022.</span>
              <span className="rich-link-card-action">Lire la publication</span>
            </span>
          </a>
        </blockquote>
      </section>
    </main>
  );
}
