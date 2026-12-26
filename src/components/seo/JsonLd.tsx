import { getNoteSharePhoto, getNoteShareText, NOTES_ORIGIN } from "@/lib/server/notes-sharing";
import { articleRoutes } from "@/lib/seo-article-routes";
import { languageUrl } from "@/lib/editions/urls";
import type { SocialPost } from "@/lib/types";

function jsonLdScript(data: unknown) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}

export function SiteJsonLd({locale}:{locale:"fr"|"en"}) {
  return jsonLdScript({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${NOTES_ORIGIN}/#website`,
        url: NOTES_ORIGIN,
        name: "Patrick Roziel",
        description:
          locale==="en" ? "Patrick Roziel’s writing, analysis and video portfolio." : "Notes, Scope et Work de Patrick Roziel : écrits, décryptages et portfolio de montage vidéo et motion design.",
        inLanguage: locale,
        publisher: { "@id": `${NOTES_ORIGIN}/#person` },
      },
      {
        "@type": "Person",
        "@id": `${NOTES_ORIGIN}/#person`,
        name: "Patrick Roziel",
        url: NOTES_ORIGIN,
        jobTitle: locale==="en"?"Video Editor & Motion Designer":"Monteur vidéo, motion designer et créateur de contenus digitaux",
        description:
          locale==="en"?"I create and edit films for the web, social media and communications.":"Je crée et monte des contenus pour le web, les réseaux sociaux et la communication. Basé à La Courneuve (93).",
        image: "https://res.cloudinary.com/ptp8diwd/image/upload/v1784742778/ih9243zrqradcoauy6vi.png",
        email: "patrickroziel@gmail.com",
        address: {
          "@type": "PostalAddress",
          addressLocality: "La Courneuve",
          postalCode: "93120",
          addressCountry: "FR",
        },
        knowsLanguage: ["fr", "en", "pl", "es"],
        knowsAbout: locale==="en"?["Video editing","Motion design","Digital content","Premiere Pro","After Effects","Visual communication"] : [
          "Montage vidéo",
          "Motion design",
          "Contenus digitaux",
          "Premiere Pro",
          "After Effects",
          "Communication visuelle",
        ],
        sameAs: [
          "https://x.com/patwithnoE",
          "https://www.tiktok.com/@patwithnoe",
          "https://github.com/patrickroziel",
          "https://www.youtube.com/watch?v=iPLN2ODs0jE",
          "https://ko-fi.com/patrickroziel",
        ],
      },
    ],
  });
}

export function ArticleJsonLd({
  post,
  path,
  section, locale,
}: {
  post: SocialPost;
  path: string;
  section: "Notes" | "Scope"; locale:"en"|"fr";
}) {
  const { title, description } = getNoteShareText(post,locale);
  const image = getNoteSharePhoto(post);
  const url = `${NOTES_ORIGIN}${languageUrl(path,locale,articleRoutes([post]))}`;
  const published = /^\d{4}-\d{2}-\d{2}/.test(post.date) ? post.date : undefined;

  return jsonLdScript({
    "@context": "https://schema.org",
    "@type": post.category === "Livre" ? "Chapter" : "Article",
    headline: title,
    description,
    inLanguage: locale,
    datePublished: published,
    mainEntityOfPage: url,
    url,
    image: image ? [image] : undefined,
    keywords: post.tags?.length ? post.tags.join(", ") : undefined,
    articleSection: section,
    author: { "@id": `${NOTES_ORIGIN}/#person` },
    publisher: { "@id": `${NOTES_ORIGIN}/#person` },
    isPartOf: { "@id": `${NOTES_ORIGIN}/#website` },
  });
}
