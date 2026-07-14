import type {
  OverviewStat,
  ProjectStat,
  SessionStat,
  ToolName,
  ToolStat,
  TokenUsage,
  MachineStat,
} from "./types";
import { addUsage, emptyUsage } from "./types";
import { collectCodexStats } from "./codex";
import { collectClaudeStats } from "./claude";
import { projectName } from "./format";
import { getMachineConfig } from "../config";

const ALL_TOOLS: ToolName[] = ["codex", "claude"];

/**
 * Pure aggregation: turn a flat list of sessions (possibly spanning many
 * machines) into an overview with per-tool, per-machine, and per-project
 * breakdowns. This is the single source of truth for the dashboard numbers.
 */
export function aggregateSessions(allSessions: SessionStat[]): OverviewStat {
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

  projects.sort((a, b) => b.combined.totalTokens - a.combined.totalTokens);

  // ── Build overview-level per-tool stats ─────────────────────────
  const byTool: Partial<Record<ToolName, ToolStat>> = {};
  let combinedTotal = emptyUsage();
  let totalSessions = 0;
  const projectSet = new Set<string>();

  const toolAcc = new Map<
    ToolName,
    { usage: TokenUsage; count: number; projects: Set<string> }
  >();
  for (const s of allSessions) {
    let a = toolAcc.get(s.tool);
    if (!a) {
      a = { usage: emptyUsage(), count: 0, projects: new Set() };
      toolAcc.set(s.tool, a);
    }
    a.usage = addUsage(a.usage, s.usage);
    a.count++;
    a.projects.add(s.projectPath);
  }

  for (const tool of ALL_TOOLS) {
    const a = toolAcc.get(tool);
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

  // ── Build per-machine stats ─────────────────────────────────────
  const machineAcc = new Map<
    string,
    { usage: TokenUsage; count: number; projects: Set<string>; lastActive: number; name: string }
  >();
  for (const s of allSessions) {
    let m = machineAcc.get(s.machineId);
    if (!m) {
      m = {
        usage: emptyUsage(),
        count: 0,
        projects: new Set(),
        lastActive: 0,
        name: s.machineName,
      };
      machineAcc.set(s.machineId, m);
    }
    m.usage = addUsage(m.usage, s.usage);
    m.count++;
    m.projects.add(s.projectPath);
    if (s.updatedAt > m.lastActive) m.lastActive = s.updatedAt;
  }

  const byMachine: MachineStat[] = [];
  for (const [machineId, m] of machineAcc) {
    byMachine.push({
      machineId,
      machineName: m.name,
      usage: m.usage,
      sessionCount: m.count,
      projectCount: m.projects.size,
      lastActive: m.lastActive,
    });
  }
  byMachine.sort((a, b) => b.usage.totalTokens - a.usage.totalTokens);

  return {
    byTool,
    byMachine,
    combined: combinedTotal,
    totalSessions,
    totalProjects: projectSet.size,
    projects,
  };
}

/**
 * Collect local token statistics from Codex + Claude Code and tag every
 * session with this machine's identity. Collectors themselves are unchanged.
 */
export async function collectLocalStats(): Promise<SessionStat[]> {
  const { machineId, machineName } = getMachineConfig();

  const [codexSessions, claudeSessions] = await Promise.all([
    collectCodexStats().catch(() => [] as SessionStat[]),
    collectClaudeStats().catch(() => [] as SessionStat[]),
  ]);

  const all = [...codexSessions, ...claudeSessions];
  for (const s of all) {
    s.machineId = machineId;
    s.machineName = machineName;
  }
  return all;
}

/**
 * Backwards-compatible helper: aggregate local stats only.
 * Equivalent to the pre-sync behavior of `collectAllStats`.
 */
export async function collectAllStats(): Promise<OverviewStat> {
  return aggregateSessions(await collectLocalStats());
}
