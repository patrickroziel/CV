import type { SocialPost } from "@/lib/types";
import { coercePostCategory } from "@/lib/post-taxonomy";
import { scopeRubricOf } from "@/lib/scope";

export const PIN_LIMIT = 2;

/** Scope's editorial rubrics, rather than its legacy category labels, own quotas. */
export function pinGroup(post: SocialPost): string {
  return post.universe === "air"
    ? `scope:${scopeRubricOf(post) ?? coercePostCategory(post)}`
    : `notes:${coercePostCategory(post)}`;
}

export function pinnedInGroup(posts: SocialPost[], post: SocialPost): SocialPost[] {
  const group = pinGroup(post);
  return posts.filter(item => item.pinned && pinGroup(item) === group);
}

export class PinQuotaError extends Error {
  constructor(public readonly group: string) {
    super(`Deux publications sont déjà épinglées dans ${group}. Choisissez celle à remplacer.`);
  }
}

/** Existing over-quota groups are left untouched; new pins and moves must fit. */
export function validatePinChanges(before: SocialPost[], after: SocialPost[]) {
  const previous = new Map(before.map(post => [post.id, post]));
  for (const post of after) {
    if (!post.pinned) continue;
    const old = previous.get(post.id);
    if (old?.pinned && pinGroup(old) === pinGroup(post)) continue;
    if (pinnedInGroup(after, post).length > PIN_LIMIT) throw new PinQuotaError(pinGroup(post));
  }
}

export function replacePin(posts: SocialPost[], post: SocialPost, replaceId?: string): SocialPost[] {
  if (replaceId) {
    const prior = posts.find(item => item.id === replaceId);
    if (!prior?.pinned || prior.id === post.id || pinGroup(prior) !== pinGroup(post))
      throw new PinQuotaError(pinGroup(post));
  }
  const next = posts.map(item => item.id === replaceId ? { ...item, pinned: false, pinnedAt: null } : item);
  validatePinChanges(posts, next.some(item => item.id === post.id) ? next.map(item => item.id === post.id ? post : item) : [...next, post]);
  return next;
}

/** Set only pin metadata, preserving every other publication field. */
export function setPostPin(posts: SocialPost[], id: string, pinned: boolean, pinnedAt: string, replaceId?: string): SocialPost[] {
  const current = posts.find(item => item.id === id);
  if (!current) throw new Error("Publication introuvable.");
  if ((!pinned || Boolean(current.pinned) === pinned) && replaceId) throw new PinQuotaError(pinGroup(current));
  if (Boolean(current.pinned) === pinned) return posts;
  const target: SocialPost = { ...current, pinned, pinnedAt: pinned ? pinnedAt : null };
  return replacePin(posts, target, replaceId).map(item => item.id === id ? target : item);
}
