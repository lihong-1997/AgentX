import type { SessionStat } from "../stats/types";

/**
 * Merge local and remote session lists, deduplicating by (tool, sessionId).
 * For duplicates, the entry with the greater `updatedAt` wins (freshest).
 * Sessions present on only one side are kept as-is, so locally-collected
 * sessions that have not been synced yet still appear.
 */
export function mergeSessions(
  local: SessionStat[],
  remote: SessionStat[]
): SessionStat[] {
  const map = new Map<string, SessionStat>();
  const key = (s: SessionStat) => `${s.tool}:${s.sessionId}`;

  // Seed with remote (all machines), then overlay local (current machine).
  for (const s of remote) map.set(key(s), s);
  for (const s of local) {
    const k = key(s);
    const existing = map.get(k);
    if (!existing || s.updatedAt > existing.updatedAt) {
      map.set(k, s);
    }
  }
  return [...map.values()];
}
