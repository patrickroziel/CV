import type { Metadata } from "next";
import { ArticleJsonLd } from "@/components/seo/JsonLd";
import { EntryReader } from "@/components/notes/EntryReader";
import {
  getNoteSharePhoto,
  getNoteShareText,
  getPublicNote,
  listPublicPosts,
  NOTES_ORIGIN,
  titleForSearch,
} from "@/lib/server/notes-sharing";
import { localizedShareText, localizedShareUrl, openGraphLocale, requestedShareLanguage, shareImageUrl } from "@/lib/server/share-locale";
import { versionOf } from "@/lib/server/editorial/fingerprint";

// A saved edit has to be visible on the next refresh.
// The public portfolio snapshot is cached independently of the page.
// Share metadata must honor the explicit language in the URL.
export const runtime = "nodejs";
export const revalidate = 300;

type NoteParams = {
  params: Promise<{ id: string }>;
};
type NoteMetadataParams = NoteParams & {
  searchParams: Promise<{ lang?: string | string[] }>;
};

export async function generateMetadata({ params, searchParams }: NoteMetadataParams): Promise<Metadata> {
  const { id } = await params;
  const post = await getPublicNote(id);

  if (!post || post.universe === "air") {
    return {
      title: "Publication indisponible — Patrick Roziel",
      description: "Cette publication n'est pas disponible.",
      robots: { index: false, follow: false },
    };
  }

  const lang = requestedShareLanguage((await searchParams).lang);
  const localized = await localizedShareText(getNoteShareText(post), lang);
  const url = `${NOTES_ORIGIN}/notes/${encodeURIComponent(id)}`;
  const subtitle = localized.subtitle;
  const cardText = subtitle || localized.description;
  const linkTitle = subtitle ? `${localized.title} — ${subtitle}` : localized.title;
  const image = shareImageUrl(id, lang, getNoteSharePhoto(post));

  return {
    metadataBase: new URL(NOTES_ORIGIN),
    other: { "pr-editorial-version": versionOf(post) },
    title: `${titleForSearch(localized.title)} — Patrick Roziel`,
    description: localized.description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      type: "article",
      locale: openGraphLocale(lang),
      siteName: "Patrick Roziel — Notes",
      url: localizedShareUrl(url, lang),
      title: linkTitle,
      description: cardText,
      images: [{
        url: image,
        secureUrl: image,
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: localized.title,
      }],
    },
    twitter: {
      card: "summary_large_image",
      title: linkTitle,
      description: cardText,
      images: [image],
    },
  };
}

export default async function BookChapterPage({ params }: NoteParams) {
  const { id } = await params;
  const posts = await listPublicPosts();
  const post = posts.find((item) => item.id === id) ?? null;
  const article = post && post.universe !== "air" ? post : null;
  const notes = posts.filter((item) => item.universe !== "air");
  return (
    <main className="article-reader-page no-print relative z-10 min-h-screen pt-24 sm:pt-28">
      {article ? <ArticleJsonLd post={article} path={`/notes/${id}`} section="Notes" /> : null}
      <EntryReader id={id} initialPost={article} seedPosts={notes} />
    </main>
  );
}
