import type { Metadata } from "next";
import { getPublicNote, getNoteSharePhoto, getNoteShareText, listPublicPosts, NOTES_ORIGIN, titleForSearch } from "@/lib/server/notes-sharing";
import { localizedShareText, localizedShareUrl, openGraphLocale, requestedShareLanguage, shareImageUrl } from "@/lib/server/share-locale";
import { AirArticle } from "@/components/air/AirArticle";
import { ArticleJsonLd } from "@/components/seo/JsonLd";
import { versionOf } from "@/lib/server/editorial/fingerprint";

export const runtime = "nodejs";
export const revalidate = 300;

export async function generateMetadata({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string | string[] }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post = await getPublicNote(id);
  if (!post || post.universe !== "air") return { title: "Article indisponible — Scope", robots: { index: false, follow: false } };
  const lang = requestedShareLanguage((await searchParams).lang);
  const localized = await localizedShareText(getNoteShareText(post), lang);
  const url = `${NOTES_ORIGIN}/air/${encodeURIComponent(id)}`;
  const image = shareImageUrl(id, lang, getNoteSharePhoto(post));
  const imageType = getNoteSharePhoto(post) ? "image/jpeg" : "image/png";
  return {
    other: { "pr-editorial-version": versionOf(post) },
    title: `${titleForSearch(localized.title)} — Scope · Patrick Roziel`,
    description: localized.description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      type: "article",
      url: localizedShareUrl(url, lang),
      title: localized.title,
      description: localized.description,
      locale: openGraphLocale(lang),
      siteName: "Patrick Roziel — Scope",
      images: [{
        url: image,
        secureUrl: image,
        width: 1200,
        height: 630,
        type: imageType,
        alt: localized.title,
      }],
    },
    twitter: { card: "summary_large_image", title: localized.title, description: localized.description, images: [image] },
  };
}

export default async function AirArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const posts = await listPublicPosts();
  const post = posts.find((item) => item.id === id) ?? null;
  const article = post && post.universe === "air" ? post : null;
  const air = posts.filter((item) => item.universe === "air");
  return (
    <main className="article-reader-page relative z-10 min-h-screen pt-24 sm:pt-28">
      {article ? <ArticleJsonLd post={article} path={`/air/${id}`} section="Scope" /> : null}
      <AirArticle id={id} initialPost={article} seedPosts={air} />
    </main>
  );
}
