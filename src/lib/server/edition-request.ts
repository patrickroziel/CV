import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import type { NativeLocale } from "@/lib/editions/urls";
export const editionRequest = cache(async () => {
  const h = await headers();
  const language = h.get("x-pr-language") || "en-US";
  const locale: NativeLocale = language === "en-US" ? "en" : "fr";
  return { language, locale, shareVariant: /^[a-f0-9]{16}$/.test(h.get("x-pr-share-variant") || ""), path: h.get("x-pr-path") || "/", requestedPath:h.get("x-pr-requested-path") || h.get("x-pr-path") || "/" };
});
