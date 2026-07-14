import type {
  OverviewStat,
  ProjectStat,
  SessionStat,
  ToolName,
  ToolStat,
  TokenUsage,
} from "./types";
import { addUsage, emptyUsage } from "./types";
import { collectCodexStats } from "./codex";
import { collectClaudeStats } from "./claude";
import { projectName } from "./format";

const ALL_TOOLS: ToolName[] = ["codex", "claude"];

/**
 * Collect token statistics from all supported tools (Codex + Claude Code)
 * and aggregate them into an overview with per-project breakdowns.
 *
 * Each collector runs independently and failures are swallowed so that
 * one tool being missing never blocks the other.
 */
export async function collectAllStats(): Promise<OverviewStat> {
  const [codexSessions, claudeSessions] = await Promise.all([
    collectCodexStats().catch(() => [] as SessionStat[]),
    collectClaudeStats().catch(() => [] as SessionStat[]),
  ]);

  const allSessions = [...codexSessions, ...claudeSessions];

  // ── Group sessions by project path ──────────────────────────────
  const projectMap = new Map<string, SessionStat[]>();
  for (const session of allSessions) {
    const key = session.projectPath;
    const list = projectMap.get(key);
    if (list) {
      list.push(session);
    } else {
      projectMap.set(key, [session]);
    }
  }

  // ── Build per-project stats ─────────────────────────────────────
  const projects: ProjectStat[] = [];
  for (const [path, sessions] of projectMap) {
    const byTool: Partial<Record<ToolName, ToolStat>> = {};
    let combined = emptyUsage();
    let sessionCount = 0;
    let lastActive = 0;

    // Single pass: accumulate per-tool usage, count, and lastActive
    const acc = new Map<
      ToolName,
      { usage: TokenUsage; count: number; lastActive: number }
    >();
    for (const s of sessions) {
      let a = acc.get(s.tool);
      if (!a) {
        a = { usage: emptyUsage(), count: 0, lastActive: 0 };
        acc.set(s.tool, a);
      }
      a.usage = addUsage(a.usage, s.usage);
      a.count++;
      if (s.updatedAt > a.lastActive) a.lastActive = s.updatedAt;
    }

    for (const tool of ALL_TOOLS) {
      const a = acc.get(tool);
      if (!a) continue;
      byTool[tool] = {
        usage: a.usage,
        sessionCount: a.count,
        projectCount: 1,
      };
      combined = addUsage(combined, a.usage);
      sessionCount += a.count;
      lastActive = Math.max(lastActive, a.lastActive);
    }

    projects.push({
      projectPath: path,
      projectName: projectName(path),
      byTool,
      combined,
      sessionCount,
      lastActive,
    });
  }

  // Sort by total tokens descending
  projects.sort((a, b) => b.combined.totalTokens - a.combined.totalTokens);

  // ── Build overview-level stats ──────────────────────────────────
  const byTool: Partial<Record<ToolName, ToolStat>> = {};
  let combinedTotal = emptyUsage();
  let totalSessions = 0;
  const projectSet = new Set<string>();

  // Single pass: accumulate per-tool usage, count, and project set
  const acc = new Map<
    ToolName,
    { usage: TokenUsage; count: number; projects: Set<string> }
  >();
  for (const s of allSessions) {
    let a = acc.get(s.tool);
    if (!a) {
      a = { usage: emptyUsage(), count: 0, projects: new Set() };
      acc.set(s.tool, a);
    }
    a.usage = addUsage(a.usage, s.usage);
    a.count++;
    a.projects.add(s.projectPath);
  }

  for (const tool of ALL_TOOLS) {
    const a = acc.get(tool);
    if (!a) continue;
    byTool[tool] = {
      usage: a.usage,
      sessionCount: a.count,
      projectCount: a.projects.size,
    };
    combinedTotal = addUsage(combinedTotal, a.usage);
    totalSessions += a.count;
    a.projects.forEach((p) => projectSet.add(p));
  }

  return {
    byTool,
    combined: combinedTotal,
    totalSessions,
    totalProjects: projectSet.size,
    projects,
  };
}