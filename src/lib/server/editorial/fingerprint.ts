import type { SocialPost } from "@/lib/types";
import { sha256 } from "./crypto";

export function stableJson(value: unknown): string {
  if (value === undefined) return "null";
  if (!value || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  return `{${Object.entries(value as Record<string, unknown>).filter(([,v]) => v !== undefined).sort(([a],[b]) => a.localeCompare(b)).map(([k,v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(",")}}`;
}
export const versionOf = (post: SocialPost) => sha256(stableJson(post));
export const contentHash = (post: SocialPost) => sha256(stableJson(post.description));
