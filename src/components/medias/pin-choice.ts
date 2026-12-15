import type { SocialPost } from "@/lib/types";
import { getL } from "@/lib/i18n-content";
import { pinnedInGroup, PIN_LIMIT } from "@/lib/pinning";

/** A cancelled or invalid choice never changes any pin. */
export function choosePinToReplace(posts: SocialPost[], target: SocialPost): string | null | undefined {
  const existing = pinnedInGroup(posts, target).filter(post => post.id !== target.id);
  if (existing.length < PIN_LIMIT) return undefined;
  const options = existing.map((post, index) => `${index + 1}. ${getL(post.title, "fr")}`).join("\n");
  const choice = window.prompt(`Deux publications sont déjà épinglées dans cette catégorie. Laquelle remplacer ?\n${options}\nSaisissez 1 ou 2 (Annuler ne change rien).`);
  if (choice === null) return null;
  const selected = existing[Number(choice) - 1];
  if (!/^[1-2]$/.test(choice) || !selected) {
    window.alert("Choix invalide : aucun épinglage modifié.");
    return null;
  }
  return selected.id;
}
