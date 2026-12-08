"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import { Mail } from "lucide-react";
import { track } from "@vercel/analytics";
import { cn } from "@/lib/utils";

const EMAIL = "patrickroziel@gmail.com";
const MAILTO = `mailto:${EMAIL}?subject=${encodeURIComponent("Contact depuis patrickroziel.com")}`;

export function ContactButton({ className }: { className?: string }) {
  const ui = useEditionCopy();
  return (
    <a
      href={MAILTO}
      onClick={() => track("contact_click")}
      className={cn(
        "group inline-flex items-center gap-2 rounded-full border border-amber-200/25 bg-amber-200/[0.06] px-4 py-2 text-sm font-medium text-zinc-100 shadow-lg backdrop-blur-md transition hover:border-amber-200/45 hover:bg-amber-200/[0.12] hover:text-white",
        className
      )}
    >
      <Mail className="h-4 w-4 text-amber-200/90" />
      <span>{ui("Contact")}</span>
    </a>
  );
}
