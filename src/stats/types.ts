export type ToolName = "codex" | "claude";

export const TOOL_COLORS: Record<ToolName, string> = {
  codex: "cyan",
  claude: "magenta",
};

export interface TokenUsage {
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  totalTokens: number;
}

export interface SessionStat {
  sessionId: string;
  tool: ToolName;
  model: string;
  title: string;
  projectPath: string;
  usage: TokenUsage;
  createdAt: number;
  updatedAt: number;
  /** Stable UUID identifying the machine that produced this session. */
  machineId: string;
  /** Human-readable name of the machine (e.g. hostname). */
  machineName: string;
}

export interface ToolStat {
  usage: TokenUsage;
  sessionCount: number;
  projectCount: number;
}

export interface MachineStat {
  machineId: string;
  machineName: string;
  usage: TokenUsage;
  sessionCount: number;
  projectCount: number;
  lastActive: number;
}

export interface ProjectStat {
  projectPath: string;
  projectName: string;
  byTool: Partial<Record<ToolName, ToolStat>>;
  combined: TokenUsage;
  sessionCount: number;
  lastActive: number;
}

export interface OverviewStat {
  byTool: Partial<Record<ToolName, ToolStat>>;
  byMachine: MachineStat[];
  combined: TokenUsage;
  totalSessions: number;
  totalProjects: number;
  projects: ProjectStat[];
}

export function emptyUsage(): TokenUsage {
  return {
    inputTokens: 0,
    cachedTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
  };
}

export function addUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    cachedTokens: a.cachedTokens + b.cachedTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    reasoningTokens: a.reasoningTokens + b.reasoningTokens,
    totalTokens: a.totalTokens + b.totalTokens,
  };
}
