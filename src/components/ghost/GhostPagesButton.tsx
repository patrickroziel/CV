"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import Link from "@/components/i18n/EditionLink";
import { Ghost } from "lucide-react";
import { Button } from "@/components/ui/button";

export function GhostPagesButton() {
  const ui = useEditionCopy();
  return (
    <Button variant="ghost" size="sm" title={ui("Liste des pages fantômes")} asChild>
      <Link href="/g">
        <Ghost className="h-3.5 w-3.5" />
        <span className="hidden lg:inline">{ui("Fantôme")}</span>
      </Link>
    </Button>
  );
}
