import { existsSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";
import type { SessionStat, TokenUsage } from "./types";

/** Resolve the Claude Code home directory. */
function getClaudeHome(): string {
  return process.env.CLAUDE_HOME || join(homedir(), ".claude");
}

/**
 * Decode a Claude Code project directory name back to a filesystem path.
 *
 * Claude Code encodes paths by replacing path separators and colons with "-":
 *   Unix:  /Users/unis/code/AgentX  ->  -Users-unis-code-AgentX
 *   Win:   C:\Users\unis\code        ->  C--Users-unis-code
 */
function decodeProjectPath(dirName: string): string {
  // Windows drive letter: "C--Users-..." -> "C:\Users\..."
  const winMatch = dirName.match(/^([A-Za-z])--(.+)$/);
  if (winMatch) {
    const drive = winMatch[1];
    const rest = winMatch[2].replace(/-/g, "\\");
    return `${drive}:\\${rest}`;
  }
  // Unix absolute path: "-Users-..." -> "/Users/..."
  if (dirName.startsWith("-")) {
    return dirName.replace(/-/g, "/");
  }
  return dirName;
}

interface UsageResult {
  usage: TokenUsage;
  model: string;
}

/**
 * Parse a Claude Code conversation JSONL file and sum all
 * assistant message `usage` objects.
 */
async function parseClaudeJsonl(filePath: string): Promise<UsageResult | null> {
  try {
    const content = await readFile(filePath, "utf-8");
    const lines = content.split("\n");

    let inputTokens = 0;
    let cacheCreation = 0;
    let cacheRead = 0;
    let outputTokens = 0;
    let model = "";

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const obj = JSON.parse(line);

        if (!model && obj.message?.model) {
          model = obj.message.model;
        }

        const usage = obj.message?.usage ?? obj.usage;
        if (usage) {
          inputTokens += usage.input_tokens || 0;
          cacheCreation += usage.cache_creation_input_tokens || 0;
          cacheRead += usage.cache_read_input_tokens || 0;
          outputTokens += usage.output_tokens || 0;
        }
      } catch {
        // skip malformed lines
      }
    }

    const totalInput = inputTokens + cacheCreation + cacheRead;
    if (totalInput === 0 && outputTokens === 0) return null;

    return {
      usage: {
        inputTokens: totalInput,
        cachedTokens: cacheRead,
        outputTokens,
        reasoningTokens: 0,
        totalTokens: totalInput + outputTokens,
      },
      model,
    };
  } catch {
    return null;
  }
}

interface ClaudeFileEntry {
  filePath: string;
  sessionId: string;
  projectPath: string;
}

/** Collect all Claude Code session token statistics. */
export async function collectClaudeStats(): Promise<SessionStat[]> {
  const claudeHome = getClaudeHome();
  const projectsDir = join(claudeHome, "projects");

  if (!existsSync(projectsDir)) return [];

  const projectDirs = await readdir(projectsDir, { withFileTypes: true }).catch(
    () => []
  );

  // Read all project directories' file listings in parallel
  const dirResults = await Promise.all(
    projectDirs
      .filter((d) => d.isDirectory())
      .map(async (dir) => {
        const dirName = String(dir.name);
        const projectPath = decodeProjectPath(dirName);
        const fullDirPath = join(projectsDir, dirName);
        const files = await readdir(fullDirPath).catch(() => [] as string[]);
        return { projectPath, fullDirPath, files };
      })
  );

  // Flatten into a list of JSONL file entries to parse
  const fileEntries: ClaudeFileEntry[] = dirResults.flatMap(
    ({ projectPath, fullDirPath, files }) =>
      files
        .filter((f: string) => f.endsWith(".jsonl"))
        .map((file) => ({
          filePath: join(fullDirPath, file),
          sessionId: file.replace(/\.jsonl$/, ""),
          projectPath,
        }))
  );

  // Parse all JSONL files + stat in parallel
  const parsed = await Promise.all(
    fileEntries.map(async (entry) => {
      const [result, s] = await Promise.all([
        parseClaudeJsonl(entry.filePath),
        stat(entry.filePath).catch(() => null),
      ]);
      if (!result || !s) return null;
      return {
        sessionId: entry.sessionId,
        projectPath: entry.projectPath,
        model: result.model,
        usage: result.usage,
        createdAt: s.birthtimeMs || s.mtimeMs,
        updatedAt: s.mtimeMs,
      };
    })
  );

  const sessions: SessionStat[] = [];
  for (const p of parsed) {
    if (!p) continue;
    sessions.push({
      sessionId: p.sessionId,
      tool: "claude",
      model: p.model,
      title: p.sessionId,
      projectPath: p.projectPath,
      usage: p.usage,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      machineId: "",
      machineName: "",
    });
  }

  return sessions;
}
