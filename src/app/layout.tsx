import { headers as requestHeaders } from "next/headers";
import {CardShareLinks} from "@/components/i18n/CardShareLinks";
import {cardRevisions} from "@/lib/server/share-edition";
import {queueEnglish} from "@/lib/server/english-jobs";
import type { Metadata } from "next";
import { Geist_Mono, Manrope } from "next/font/google";
import { PortfolioProvider } from "@/components/providers/PortfolioProvider";
import { SkillDetailProvider } from "@/components/skills/SkillDetailProvider";
import { SiteChrome } from "@/components/layout/SiteChrome";
import { SiteJsonLd } from "@/components/seo/JsonLd";
import { NOTES_ORIGIN } from "@/lib/server/notes-sharing";
import { Analytics } from "@vercel/analytics/next";
import { articleRoutes } from "@/lib/seo-article-routes";
import { ArticleRouteProvider, EditionProvider } from "@/components/i18n/EditionLink";
import { editionRequest } from "@/lib/server/edition-request";
import { editionBundle, navigationData } from "@/lib/server/english-data";
import { universeFromPath } from "@/lib/universe";
import "./globals.css";
import "./article-typography.css";

const workSans = Manrope({
  variable: "--font-work-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(NOTES_ORIGIN), title: "Patrick Roziel", applicationName:"Patrick Roziel",
  authors:[{name:"Patrick Roziel",url:NOTES_ORIGIN}], creator:"Patrick Roziel",
  verification:{google:"NLj8M7f3PPPdLcBNph-KpFeT-0d1wKJY93jyC7BTHoM"}
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { locale, language, path } = await editionRequest();
  const {data,pending} = await editionBundle(locale);
  if (pending && process.env.MODULAR_RENDER!=="sandbox-v2") queueEnglish();
  const initialData = navigationData(data);
  if(process.env.MODULAR_RENDER==="sandbox-v2" && !(await requestHeaders()).has("x-shadow-control") && /^\/(?:fr\/|en\/)?lights\/?$/.test(path)){
    initialData.lightNotes=[];
    initialData.socialPosts=initialData.socialPosts.map(post=>({...post,inlineMedia:[],description:""}));
  }
  const revisions = (language==="en-US" || language==="fr") ? await cardRevisions(path,locale) : {};
  return (
    <html lang={path.startsWith("/pl/notes/")?"pl":language==="es"?"es":locale} className="dark" data-universe={universeFromPath(path)}>
      <body
        className={`${workSans.variable} ${geistMono.variable} min-h-screen bg-zinc-950 text-zinc-50 antialiased`}
      >
        <SiteJsonLd locale={locale} />
        <EditionProvider value={language}><ArticleRouteProvider value={articleRoutes(data.socialPosts)}><CardShareLinks value={revisions}><PortfolioProvider key={language} initialData={initialData} initialLocale={locale}>
          <SkillDetailProvider>
            <SiteChrome>{children}</SiteChrome>
          </SkillDetailProvider>
        </PortfolioProvider></CardShareLinks></ArticleRouteProvider></EditionProvider>
        {process.env.MODULAR_RENDER!=="sandbox-v2" && <Analytics />}
      </body>
    </html>
  );
}
