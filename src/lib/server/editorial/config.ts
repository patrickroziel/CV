export const SCOPES = ["editorial:read", "editorial:write", "editorial:publish", "editorial:media", "editorial:restore", "offline_access"] as const;
export type EditorialScope = typeof SCOPES[number];
export type Principal = { subject: "307225840"; clientId: string; scopes: string[] };
export class EditorialError extends Error {
  constructor(public code: string, message: string, public status = 400) { super(message); }
}
export function requireScope(principal: Principal, scope: EditorialScope) {
  if (principal.subject !== "307225840" || !principal.scopes.includes(scope))
    throw new EditorialError("insufficient_scope", `Autorisation requise : ${scope}.`, 403);
}
export function editorialBase() {
  const preview = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined;
  const url = new URL(process.env.EDITORIAL_BASE_URL || preview || "https://patrickroziel.com");
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash)
    throw new EditorialError("configuration", "Origine éditoriale HTTPS invalide.", 503);
  return url.origin;
}
export const EDITORIAL_MCP_PATHS = ["/api/editorial/mcp", "/api/editorial/v2/mcp"] as const;
export type EditorialMcpPath = typeof EDITORIAL_MCP_PATHS[number];
export function editorialResource(path: EditorialMcpPath = "/api/editorial/mcp") {
  return `${editorialBase()}${path}`;
}
export function isEditorialResource(value: string | null | undefined) {
  return EDITORIAL_MCP_PATHS.some((path) => value === editorialResource(path));
}
export const resourceUrl = () => editorialResource("/api/editorial/mcp");
export function assertEnabled(write = false) {
  if (process.env.EDITORIAL_MCP_ENABLED !== "true") throw new EditorialError("disabled", "Connecteur éditorial désactivé.", 503);
  if (!process.env.EDITORIAL_CRYPTO_KEY) throw new EditorialError("configuration", "Chiffrement éditorial non configuré.", 503);
  if (process.env.VERCEL_ENV === "preview" && !/^patrick-roziel\/sandbox\/[a-zA-Z0-9_-]+$/.test(process.env.R2_STORE_PREFIX ?? ""))
    throw new EditorialError("isolation", "Le Preview exige un espace R2 isolé.", 503);
  if (write && process.env.EDITORIAL_WRITES_ENABLED !== "true") throw new EditorialError("read_only", "Écritures éditoriales désactivées.", 403);
}
