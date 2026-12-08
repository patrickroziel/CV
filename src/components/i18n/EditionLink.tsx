"use client";
import Link from "next/link";
import { createContext, useContext, type ComponentProps } from "react";
import { usePathname } from "next/navigation";
import { languageUrl, unprefix } from "@/lib/editions/urls";

export const EditionLanguage = createContext("en-US");
export const useEditionLanguage = () => useContext(EditionLanguage);
export function usePublicPathname() { return unprefix(usePathname() || "/"); }
export default function EditionLink({href, ...props}: ComponentProps<typeof Link>) {
  const language = useEditionLanguage();
  return <Link {...props} href={typeof href === "string" ? languageUrl(href,language) : href} />;
}

export const EditionProvider = EditionLanguage.Provider;
