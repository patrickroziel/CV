/**
 * The deployed snapshot is only a deliberate fallback for environments without R2.
 * Reject missing or failed configured storage so Next ISR can retain the last
 * successful public result instead of caching an obsolete build snapshot.
 */
export async function readCacheableSnapshot<T>(
  configured: boolean,
  read: () => Promise<T | null>,
  offlineSnapshot: () => T,
): Promise<T> {
  if (!configured) return offlineSnapshot();
  const saved = await read();
  if (saved === null) throw new Error("Le document de contenu R2 est indisponible.");
  return saved;
}
