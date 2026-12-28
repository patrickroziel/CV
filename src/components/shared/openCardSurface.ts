import type { MouseEvent } from "react";

/** Delegate a plain click on the card's free surface to its existing accessible link. */
export function openCardSurface(event: MouseEvent<HTMLElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = event.target;
  if (!(target instanceof Element) || !event.currentTarget.contains(target) || target.closest("a,button,input,textarea,select,label,summary,video,audio,iframe,[role=button],[role=link],[contenteditable=true]")) return;
  if (window.getSelection()?.toString()) return;
  event.currentTarget.querySelector<HTMLAnchorElement>("a[data-card-primary]")?.click();
}
