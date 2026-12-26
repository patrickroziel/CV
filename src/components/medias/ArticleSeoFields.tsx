"use client";
import type { ArticleSeo } from "@/lib/seo-article-routes";
import { legacyArticleRoutes, suggestedArticleSlug } from "@/lib/seo-article-routes";
import type { SocialPost } from "@/lib/types";
import { getL } from "@/lib/i18n-content";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
export function ArticleSeoFields({id,universe,category,title,subtitle,value,onChange}:{id?:string;universe:"notes"|"air";category?:string;title:SocialPost["title"];subtitle?:SocialPost["subtitle"];value?:ArticleSeo;onChange:(value:ArticleSeo)=>void}){
  const section=universe==="air"?"scope":"notes",historic=id?legacyArticleRoutes[id]:undefined;
  const update=(key:keyof ArticleSeo,next:string)=>onChange({...value,[key]:next});
  return <details className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
    <summary className="cursor-pointer text-sm font-medium text-cyan-100">Référencement naturel (SEO)</summary>
    <p className="mt-2 text-xs leading-5 text-zinc-400">Les champs vides utilisent le titre et le résumé de l’article. L’adresse est générée à la première publication. Un changement volontaire conserve les anciennes adresses.</p>
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {(["fr","en"] as const).map(locale=>{
        const suffix=locale==="fr"?"Fr":"En";
        const slugKey=("slug"+suffix) as "slugFr"|"slugEn",titleKey=("title"+suffix) as "titleFr"|"titleEn",descKey=("description"+suffix) as "descriptionFr"|"descriptionEn";
        const suggested=historic?.[locale]||suggestedArticleSlug({title,subtitle,category:category as SocialPost["category"]},locale),slug=value?.[slugKey]||suggested;
        return <div key={locale} className="grid min-w-0 gap-2">
          <Label>{locale==="fr"?"Français":"English"}</Label>
          <Label htmlFor={"seo-slug-"+locale}>Adresse (slug)</Label>
          <Input id={"seo-slug-"+locale} value={value?.[slugKey]??""} maxLength={90} placeholder={suggested} onChange={e=>update(slugKey,e.target.value)}/>
          <p className="break-all text-xs text-zinc-400">patrickroziel.com/{locale==="fr"?"fr/":""}{section}/{slug}</p>
          <Button type="button" variant="outline" size="sm" onClick={()=>update(slugKey,suggestedArticleSlug({title,subtitle,category:category as SocialPost["category"]},locale))}>Générer depuis le titre</Button>
          <Label htmlFor={"seo-title-"+locale}>Titre SEO</Label>
          <Input id={"seo-title-"+locale} maxLength={120} value={value?.[titleKey]??""} placeholder={getL(title,locale)} onChange={e=>update(titleKey,e.target.value)}/>
          <p className="text-xs text-zinc-500">{(value?.[titleKey]??"").length}/120 caractères (idéalement 50–60)</p>
          <Label htmlFor={"seo-description-"+locale}>Méta-description</Label>
          <textarea id={"seo-description-"+locale} maxLength={320} rows={3} value={value?.[descKey]??""} placeholder="Résumé automatique si vide" onChange={e=>update(descKey,e.target.value)} className="w-full rounded-xl border border-white/15 bg-black/20 p-3 text-sm text-white"/>
          <p className="text-xs text-zinc-500">{(value?.[descKey]??"").length}/320 caractères (idéalement 150–160)</p>
          <div className="grid gap-1 rounded-xl border border-white/10 p-3"><span className="text-[11px] text-zinc-400">Aperçu indicatif Google</span><span className="break-words text-sm text-sky-300">{value?.[titleKey]||getL(title,locale)||"Titre de l’article"} — Patrick Roziel</span><span className="break-words text-xs text-zinc-300">{value?.[descKey]||"Résumé de la publication"}</span></div>
        </div>;
      })}
    </div>
  </details>;
}
