import { Database } from "bun:sqlite";
import { existsSync, readdirSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";
import type { SessionStat, TokenUsage } from "./types";

/** Resolve the Codex home directory. */
function getCodexHome(): string {
  return process.env.CODEX_HOME || join(homedir(), ".codex");
}

/** Strip the \\?\ extended-length prefix on Windows. */
function normalizePath(p: string): string {
  return p.replace(/^\\\\\?\\/, "");
}

/** Find the highest-numbered state_*.sqlite database. */
function findStateDb(codexHome: string): string | null {
  if (!existsSync(codexHome)) return null;
  const files = readdirSync(codexHome);
  const stateFiles: { name: string; num: number }[] = [];
  for (const f of files) {
    const match = f.match(/^state_(\d+)\.sqlite$/);
    if (match) stateFiles.push({ name: f, num: parseInt(match[1]) });
  }
  stateFiles.sort((a, b) => b.num - a.num);
  return stateFiles.length > 0 ? join(codexHome, stateFiles[0].name) : null;
}

/**
 * Scan the sessions/ directory once and build a map of
 * session_id -> jsonl file path for later lookups.
 */
async function buildSessionFileMap(
  codexHome: string
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const sessionsDir = join(codexHome, "sessions");
  if (!existsSync(sessionsDir)) return map;

  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.name.endsWith(".jsonl")) {
        // Filename format: rollout-2026-07-14T11-25-29-<uuid>.jsonl
        const match = entry.name.match(
          /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
        );
        if (match) map.set(match[1], fullPath);
      }
    }
  }

  await walk(sessionsDir);
  return map;
}

/**
 * Parse a Codex session JSONL file and return the *last* token_count
 * event's cumulative total_token_usage (the most up-to-date aggregate).
 */
async function parseJsonlTokens(filePath: string): Promise<TokenUsage | null> {
  try {
    const content = await readFile(filePath, "utf-8");
    const lines = content.split("\n");
    let lastUsage: Record<string, number> | null = null;

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const obj = JSON.parse(line);
        if (
          obj.type === "event_msg" &&
          obj.payload?.type === "token_count"
        ) {
          lastUsage = obj.payload.info?.total_token_usage ?? null;
        }
      } catch {
        // skip malformed lines
      }
    }

    if (!lastUsage) return null;
    const input = lastUsage.input_tokens || 0;
    const output = lastUsage.output_tokens || 0;
    return {
      inputTokens: input,
      cachedTokens: lastUsage.cached_input_tokens || 0,
      outputTokens: output,
      reasoningTokens: lastUsage.reasoning_output_tokens || 0,
      totalTokens: lastUsage.total_tokens || input + output,
    };
  } catch {
    return null;
  }
}

/** Collect all Codex session token statistics. */
export async function collectCodexStats(): Promise<SessionStat[]> {
  const codexHome = getCodexHome();
  const dbPath = findStateDb(codexHome);

  if (!dbPath || !existsSync(dbPath)) return [];

  // Start the async session-file map build; the SQLite query below is
  // synchronous and doesn't depend on it, so they overlap.
  const sessionFileMapP = buildSessionFileMap(codexHome).catch(
    () => new Map<string, string>()
  );

  let db: Database;
  try {
    db = new Database(dbPath, { readonly: true });
    db.exec("PRAGMA busy_timeout = 3000");
  } catch {
    return [];
  }

  let rows: Record<string, unknown>[];
  try {
    rows = db.query(`
      SELECT id, cwd, title, tokens_used, model,
             created_at, updated_at, created_at_ms, updated_at_ms,
             has_user_event
      FROM threads
      WHERE tokens_used > 0
      ORDER BY created_at DESC
    `).all() as Record<string, unknown>[];
  } catch {
    db.close();
    return [];
  }
  db.close();

  const sessionFileMap = await sessionFileMapP;

  // Kick off all independent JSONL parses in parallel
  const usageResults = await Promise.all(
    rows.map((row) => {
      const jsonlPath = sessionFileMap.get(row.id as string);
      return jsonlPath ? parseJsonlTokens(jsonlPath) : Promise.resolve(null);
    })
  );

  const sessions: SessionStat[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const sessionId = row.id as string;
    const projectPath = normalizePath(row.cwd as string);
    const createdAtMs = (row.created_at_ms as number) || (row.created_at as number) * 1000;
    const updatedAtMs = (row.updated_at_ms as number) || (row.updated_at as number) * 1000;

    let usage: TokenUsage | null = usageResults[i];

    // Fallback: use the coarse tokens_used from SQLite
    if (!usage) {
      const total = (row.tokens_used as number) || 0;
      usage = {
        inputTokens: total,
        cachedTokens: 0,
        outputTokens: 0,
        reasoningTokens: 0,
        totalTokens: total,
      };
    }

    sessions.push({
      sessionId,
      tool: "codex",
      model: (row.model as string) || "",
      title: (row.title as string) || "",
      projectPath,
      usage,
      createdAt: createdAtMs,
      updatedAt: updatedAtMs,
      machineId: "",
      machineName: "",
    });
  }

  return sessions;
}
