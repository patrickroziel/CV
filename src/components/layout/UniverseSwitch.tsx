"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import Link from "@/components/i18n/EditionLink";
import { usePublicPathname as usePathname } from "@/components/i18n/EditionLink";
import { AirIcon, LightsIcon, WaterIcon, WoodIcon } from "@/components/layout/universe-icons";
import { cn } from "@/lib/utils";
import { universeFromPath, type SiteUniverse } from "@/lib/universe";

export function useUniverse(): SiteUniverse {
  return universeFromPath(usePathname());
}

export function UniverseSwitch({ className }: { className?: string }) {
  const ui = useEditionCopy();
  const active = useUniverse();
  return <nav aria-label={ui("Les quatre univers")} className={cn(
    "inline-flex shrink-0 items-center rounded-full border border-cyan-300/20 bg-cyan-100/[0.05] p-0.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] backdrop-blur-xl",
    className,
  )}>
    {([
      { href: "/notes", label: "Notes", key: "medias" as const, icon: WaterIcon, hint: "Écrits, images et musiques" },
      { href: "/air", label: "Scope", key: "air" as const, icon: AirIcon, hint: "Scope — Décryptages, récits et analyses" },
      { href: "/work", label: "Work", key: "portfolio" as const, icon: WoodIcon, hint: "Portfolio, CV et compétences" },
      { href: "/lights", label: "Lights", key: "lights" as const, icon: LightsIcon, hint: "Fil de médias" },
    ]).map(({ href, label, key, icon: Icon, hint }) =>
      <Link key={key} href={href} title={ui(hint)} aria-current={active === key ? "page" : undefined}
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold tracking-wide transition sm:gap-1.5 sm:px-3 sm:text-xs",
          active === key ? "bg-cyan-200 text-zinc-950 shadow-md shadow-cyan-300/25" : "text-zinc-400 hover:bg-white/10 hover:text-zinc-100",
        )}>
        <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" /><span className="whitespace-nowrap">{label}</span>
      </Link>
    )}
  </nav>;
}
