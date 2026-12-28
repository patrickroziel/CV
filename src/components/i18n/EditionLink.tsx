"use client";
import Link from "next/link";
import { createContext, useContext, type ComponentProps } from "react";
import { usePathname } from "next/navigation";
import { legacyArticleRoutes, type ArticleRoutes } from "@/lib/seo-article-routes";
import { languageUrl, unprefix } from "@/lib/editions/urls";

export const EditionLanguage = createContext("en-US");
export const useEditionLanguage = () => useContext(EditionLanguage);
export const ArticleRouteProvider = createContext<ArticleRoutes>(legacyArticleRoutes);
export const useArticleRoutes = () => useContext(ArticleRouteProvider);
export function usePublicPathname() { return unprefix(usePathname() || "/",useArticleRoutes()); }
export default function EditionLink({href, ...props}: ComponentProps<typeof Link>) {
  const language = useEditionLanguage();
  const routes=useArticleRoutes();
  return <Link {...props} href={typeof href === "string" ? languageUrl(href,language,routes) : href} />;
}

export const EditionProvider = EditionLanguage.Provider;
