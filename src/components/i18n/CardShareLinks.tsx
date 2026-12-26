"use client";

import {createContext,useContext} from "react";
import {languageUrl,SITE_ORIGIN,unprefix} from "@/lib/editions/urls";
import {useEditionLanguage,useArticleRoutes} from "./EditionLink";

const CardRevisions = createContext<Readonly<Record<string,string>>>({});
export const CardShareLinks = CardRevisions.Provider;

export function useCardShareUrl(href:string) {
  const language = useEditionLanguage();
  const routes = useArticleRoutes();
  const revisions = useContext(CardRevisions);
  const target = new URL(href,SITE_ORIGIN);
  if (target.origin !== SITE_ORIGIN) return target.href;
  const url = new URL(languageUrl(target.pathname + target.search + target.hash,language,routes),SITE_ORIGIN);
  if (language === "en-US" || language === "fr") {
    const revision = revisions[unprefix(url.pathname,routes)];
    if (revision) url.searchParams.set("card",revision);
  }
  return url.href;
}
