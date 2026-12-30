import "server-only";
import { prepareArticleParts, articleBodyId } from "@/lib/article-parts";
import { publicationExcerpt } from "@/lib/publication-excerpt";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { getL } from "@/lib/i18n-content";
import type { SocialPost } from "@/lib/types";
import type { NativeLocale } from "@/lib/editions/urls";

// Scope links to a separate reader. Book cards only show the section index.
// Ordinary Notes still need their complete text for inline expansion.
export function feedPreview(post: SocialPost, locale: NativeLocale, language?: string) {
  const scope = post.universe === "air";
  const source = getL(post.description, locale);
  if (!scope && coercePostCategory(post) !== "Livre") {
    // Opt-in only for an isolated, full-navigation feed build.
    // Keep the entire inline article, never write the projection to the editor.
    const enabled = (locale === "fr" && process.env.SAFARI_LAB_FR === "1") ||
      (language !== undefined && ["fr", "fr-FR", "en-US", "es", "pl"].includes(language) &&
       process.env.SAFARI_LAB_LOCALES?.split(",").includes(language));
    // Keep the edition chosen upstream (including Spanish approval and Polish fallback).
    const isolated = process.env.MODULAR_RENDER === "sandbox-v2" &&
      process.env.VERCEL_ENV !== "production" &&
      (process.env.VERCEL_ENV === "preview" || process.env.CF_NAVIGATION_LAB === "1");
    if (enabled && source && isolated) {
      // Do not ship translation tracking hashes in a read-only feed.
      // Keep localized titles (URLs), notes and the selected full article.
      return { ...post, description: source, englishSources: undefined };
    }
    return post;
  }
  const article = prepareArticleParts(source, articleBodyId(scope ? "air" : "notes", post.id), true, !scope);
  return {
    ...post,
    description: scope ? publicationExcerpt(article.html, 420).html : "",
    previewParts: article.parts,
    explanatoryNotes: undefined,
    englishSources: undefined,
    inlineMedia: post.inlineMedia?.filter(item => item.type !== "text"),
  };
}
