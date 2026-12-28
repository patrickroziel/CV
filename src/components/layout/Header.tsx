"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, FileDown, ImageIcon, Pencil, Ellipsis, Ghost } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import Link, { usePublicPathname } from "@/components/i18n/EditionLink";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import dynamic from "next/dynamic";
const WallpaperEditor = dynamic(() => import("@/components/background/WallpaperEditor").then(m => m.WallpaperEditor));
import { UniverseSwitch, useUniverse } from "@/components/layout/UniverseSwitch";
import { downloadPortfolioSnapshot } from "@/lib/storage";
import { SiteTranslator } from "@/components/translation/SiteTranslator";
import { UniversalSearch } from "@/components/layout/UniversalSearch";
import { TipsLink } from "@/components/layout/SupportBar";

export function Header() {
  const ui = useEditionCopy();
  const { editMode, setEditMode, editAllowed, cloudStatus, data, showToast } = usePortfolio();
  const universe = useUniverse();
  const isNotes = universe === "medias";
  const isAir = universe === "air";
  const isLights = universe === "lights";
  const [wallpaperOpen, setWallpaperOpen] = useState(false);
  const pathname = usePublicPathname();
  const [feedSlot, setFeedSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1199px), (max-height: 520px)");
    const sync = () => {
      const preferred = document.querySelector<HTMLElement>("[data-site-tools-slot]");
      const fallback = document.getElementById("site-tools-fallback");
      setFeedSlot(media.matches ? preferred ?? fallback : null);
    };
    sync();
    media.addEventListener("change", sync);
    // App Router pages and readers may mount after the shared header.
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => { observer.disconnect(); media.removeEventListener("change", sync); };
  }, [pathname]);
  const toolsInFeed = !!feedSlot?.isConnected;

  const tools = (
    <div className="editorial-tools-row" role="group" aria-label={ui("Outils du site")}>
          <TipsLink />
          <SiteTranslator />
          <UniversalSearch />
          {editAllowed && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" aria-label={ui("Administration")} title={ui("Administration")}>
                  <Ellipsis className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {editMode && !isNotes && !isAir && !isLights && (
                  <DropdownMenuItem onSelect={() => setWallpaperOpen(true)}>
                    <ImageIcon />{ui("Fond")}
                  </DropdownMenuItem>
                )}
                {editMode && (
                  <DropdownMenuItem onSelect={() => {
                    downloadPortfolioSnapshot(data);
                    showToast("Export JSON téléchargé · brouillons inclus");
                  }}>
                    <FileDown />{ui("Exporter")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                  <Link href="/g"><Ghost />Ghost Pages</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {editAllowed && (
            <Button
              variant={editMode ? "default" : "secondary"}
              size="sm"
              onClick={() => setEditMode(!editMode)}
              className="gap-1.5"
              title={ui(editMode ? "Quitter" : "Modifier")}
              aria-label={ui(editMode ? "Quitter le mode édition" : "Modifier")}
            >
              {editMode ? (
                <><Eye className="h-3.5 w-3.5" /><span className="hidden lg:inline">{ui("Quitter")}</span></>
              ) : (
                <><Pencil className="h-3.5 w-3.5" /><span className="hidden sm:inline">{ui("Modifier")}</span></>
              )}
            </Button>
          )}
        </div>
  );
  return (
    <header data-tools-in-feed={toolsInFeed ? "true" : undefined} data-editing={editMode ? "true" : undefined} className="editorial-header no-print fixed inset-x-0 top-0 z-40 border-b border-cyan-100/10 bg-[#031014]/55 shadow-[inset_0_-1px_0_0_rgba(255,255,255,0.04)] backdrop-blur-2xl supports-[backdrop-filter]:bg-[#031014]/42">
      {editMode && (
        <div className="editorial-edit-status border-b border-cyan-200/10 bg-cyan-200/[0.08] px-3 py-0.5 text-center text-[10px] font-medium leading-tight text-cyan-50/80 sm:px-4 sm:py-1.5 sm:text-[11px]">
          {ui(cloudStatus === "local" ? "Mode édition · sauvegarde locale" : cloudStatus === "saved" ? "Mode édition · synchronisé dans le cloud" : cloudStatus === "saving" ? "Mode édition · sauvegarde en cours…" : "Mode édition · enregistrement non abouti, réessaie")}
        </div>
      )}

      <div className="site-header-bar mx-auto max-w-[1180px] px-2 sm:px-8">
        <div className="editorial-primary-row">
          <UniverseSwitch className="editorial-universe-switch" />
        </div>
        {toolsInFeed && feedSlot ? createPortal(tools, feedSlot) : tools}
      </div>

      {editMode && <WallpaperEditor open={wallpaperOpen} onOpenChange={setWallpaperOpen} />}
    </header>
  );
}
