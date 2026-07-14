import { getSupabaseClient, getValidSession } from "../supabase/client";
import type { SessionStat, TokenUsage, ToolName } from "../stats/types";

interface MachineRow {
  machine_id: string;
  name: string;
}

interface SessionRow {
  machine_id: string;
  tool: string;
  session_id: string;
  model: string | null;
  title: string | null;
  project_path: string | null;
  input_tokens: number | null;
  cached_tokens: number | null;
  output_tokens: number | null;
  reasoning_tokens: number | null;
  total_tokens: number | null;
  created_at: string;
  updated_at: string;
}

function rowToSession(row: SessionRow, nameMap: Map<string, string>): SessionStat {
  const usage: TokenUsage = {
    inputTokens: row.input_tokens ?? 0,
    cachedTokens: row.cached_tokens ?? 0,
    outputTokens: row.output_tokens ?? 0,
    reasoningTokens: row.reasoning_tokens ?? 0,
    totalTokens: row.total_tokens ?? 0,
  };
  const machineId = row.machine_id;
  return {
    sessionId: row.session_id,
    tool: row.tool as ToolName,
    model: row.model ?? "",
    title: row.title ?? "",
    projectPath: row.project_path ?? "",
    usage,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
    machineId,
    machineName: nameMap.get(machineId) ?? machineId,
  };
}

/**
 * Fetch all of the current user's sessions (and machines for name mapping)
 * from Supabase. RLS restricts results to the authenticated user.
 * Throws on network/auth errors so callers can fall back to local-only.
 */
export async function fetchRemoteSessions(): Promise<SessionStat[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const session = await getValidSession();
  if (!session) return [];

  const PAGE = 1000;

  // Fetch machines and the first sessions page in parallel -- the nameMap
  // is only consumed in rowToSession, which runs after both resolve.
  const [machinesRes, firstPageRes] = await Promise.all([
    client.from("machines").select("machine_id, name"),
    client.from("sessions").select("*").range(0, PAGE - 1),
  ]);
  if (machinesRes.error)
    throw new Error(`Failed to fetch machines: ${machinesRes.error.message}`);
  if (firstPageRes.error)
    throw new Error(`Failed to fetch sessions: ${firstPageRes.error.message}`);

  // Machine id -> display name.
  const nameMap = new Map<string, string>();
  for (const m of (machinesRes.data as MachineRow[] | null) ?? []) {
    nameMap.set(m.machine_id, m.name);
  }

  const sessions: SessionStat[] = [];
  let rows = (firstPageRes.data as SessionRow[] | null) ?? [];
  let from = 0;
  while (rows.length > 0) {
    for (const row of rows) sessions.push(rowToSession(row, nameMap));
    if (rows.length < PAGE) break;
    from += PAGE;
    const { data, error } = await client
      .from("sessions")
      .select("*")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`Failed to fetch sessions: ${error.message}`);
    rows = (data as SessionRow[] | null) ?? [];
  }
  return sessions;
}
