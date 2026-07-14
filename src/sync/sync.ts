import { getSupabaseClient, getValidSession } from "../supabase/client";
import { collectLocalStats } from "../stats/aggregator";
import { getMachineConfig } from "../config";

export interface SyncResult {
  synced: number;
  machine: string;
}

/** Upsert row shape for the `sessions` table. */
interface SessionInsert {
  machine_id: string;
  user_id: string;
  tool: string;
  session_id: string;
  model: string;
  title: string;
  project_path: string;
  input_tokens: number;
  cached_tokens: number;
  output_tokens: number;
  reasoning_tokens: number;
  total_tokens: number;
  created_at: string;
  updated_at: string;
}

const BATCH_SIZE = 500;

/**
 * Collect local stats and upsert them to Supabase for the current user.
 * Registers/refreshes this machine first, then batches session upserts.
 * Throws if Supabase is not configured or the user is not logged in.
 */
export async function syncStats(): Promise<SyncResult> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      "Supabase is not configured. Set AGENTX_SUPABASE_URL and AGENTX_SUPABASE_ANON_KEY."
    );
  }

  // Start local I/O immediately -- it's independent of the auth/machine calls.
  const sessionsPromise = collectLocalStats();

  const session = await getValidSession();
  if (!session) {
    throw new Error("Not logged in. Run `agentx login` first.");
  }

  const userId = session.user.id;
  const { machineId, machineName } = getMachineConfig();

  // Register / refresh this machine.
  const { error: mErr } = await client.from("machines").upsert(
    {
      machine_id: machineId,
      user_id: userId,
      name: machineName,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: "machine_id" }
  );
  if (mErr) throw new Error(`Failed to register machine: ${mErr.message}`);

  const sessions = await sessionsPromise;
  if (sessions.length === 0) {
    return { synced: 0, machine: machineName };
  }

  const rows: SessionInsert[] = sessions.map((s) => ({
    machine_id: machineId,
    user_id: userId,
    tool: s.tool,
    session_id: s.sessionId,
    model: s.model,
    title: s.title,
    project_path: s.projectPath,
    input_tokens: s.usage.inputTokens,
    cached_tokens: s.usage.cachedTokens,
    output_tokens: s.usage.outputTokens,
    reasoning_tokens: s.usage.reasoningTokens,
    total_tokens: s.usage.totalTokens,
    created_at: new Date(s.createdAt).toISOString(),
    updated_at: new Date(s.updatedAt).toISOString(),
  }));

  let synced = 0;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const { error } = await client.from("sessions").upsert(batch, {
      onConflict: "user_id,tool,session_id",
    });
    if (error) throw new Error(`Session upsert failed: ${error.message}`);
    synced += batch.length;
  }

  return { synced, machine: machineName };
}
