import type { PortfolioData } from "./types";
export type PinChange = { id: string; pinned: boolean; pinnedAt: string | null };
/** Return a delta only when no non-pin field changed. */
export function pinOnlyChanges(saved: string, next: string): PinChange[] | null {
  try {
    const before = JSON.parse(saved) as PortfolioData;
    const after = JSON.parse(next) as PortfolioData;
    if (!Array.isArray(before.socialPosts) || !Array.isArray(after.socialPosts)) return null;
    const previous = new Map(before.socialPosts.map(p => [p.id, p]));
    if (previous.size !== before.socialPosts.length || after.socialPosts.length !== before.socialPosts.length) return null;
    const strip = (data: PortfolioData) => ({...data, socialPosts: data.socialPosts.map(post => {
      const {pinned, pinnedAt, ...rest} = post;
      void pinned; void pinnedAt;
      return rest;
    })});
    if (JSON.stringify(strip(before)) !== JSON.stringify(strip(after))) return null;
    const changes: PinChange[] = [];
    const seen = new Set<string>();
    for (const post of after.socialPosts) {
      const old = previous.get(post.id);
      if (!old || seen.has(post.id)) return null;
      seen.add(post.id);
      if (old.pinned === post.pinned && old.pinnedAt === post.pinnedAt) continue;
      if (typeof post.pinned !== "boolean" || (post.pinned ? typeof post.pinnedAt !== "string" : post.pinnedAt !== null)) return null;
      changes.push({id:post.id,pinned:post.pinned,pinnedAt:post.pinnedAt??null});
    }
    return changes.length && changes.length <= 100 ? changes : null;
  } catch { return null; }
}
