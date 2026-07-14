import { Box, Text } from "ink";
import { TOOL_COLORS } from "../../stats/types";
import type { ProjectStat } from "../../stats/types";
import { formatNumber, formatTokens, formatDate } from "../../stats/format";

interface ProjectTableProps {
  projects: ProjectStat[];
}

/** Column widths - kept compact to fit 80-col terminals. */
const COL = {
  name: 20,
  codex: 10,
  claude: 10,
  total: 10,
};

function pad(s: string, width: number, align: "left" | "right" = "right"): string {
  if (align === "left") return s.slice(0, width).padEnd(width);
  return s.slice(0, width).padStart(width);
}

const SEP_LEN = COL.name + 2 + COL.codex + 2 + COL.claude + 2 + COL.total;

/** Per-project breakdown table. */
export default function ProjectTable({ projects }: ProjectTableProps) {
  if (projects.length === 0) {
    return (
      <Box borderStyle="round" borderColor="gray" paddingX={1} paddingY={1}>
        <Text dimColor italic>No project data found.</Text>
      </Box>
    );
  }

  const maxTotal = Math.max(
    ...projects.map((p) => p.combined.totalTokens),
    1
  );

  return (
    <Box flexDirection="column" borderStyle="round" borderColor="gray" paddingX={1}>
      <Box marginBottom={1}>
        <Text bold color="yellow">{" By Project "}</Text>
      </Box>

      {/* Header */}
      <Text dimColor>
        <Text>{"  "}</Text>
        <Text>{pad("Project", COL.name, "left")}</Text>
        <Text>{"  "}</Text>
        <Text>{pad("Codex", COL.codex)}</Text>
        <Text>{"  "}</Text>
        <Text>{pad("Claude", COL.claude)}</Text>
        <Text>{"  "}</Text>
        <Text>{pad("Total", COL.total)}</Text>
      </Text>
      <Text dimColor>{"  " + "\u2500".repeat(SEP_LEN)}</Text>

      {/* Rows */}
      {projects.map((p) => {
        const codexTokens = p.byTool.codex?.usage.totalTokens || 0;
        const claudeTokens = p.byTool.claude?.usage.totalTokens || 0;
        const barLen = Math.round((p.combined.totalTokens / maxTotal) * 14);
        const bar = "\u2588".repeat(Math.max(0, barLen));
        const shortPath = p.projectPath.length > 50
          ? "..." + p.projectPath.slice(-47)
          : p.projectPath;

        return (
          <Box key={p.projectPath} flexDirection="column">
            {/* Main row: name + tokens + bar */}
            <Text>
              <Text>{"  "}</Text>
              <Text bold color="white">{pad(p.projectName, COL.name, "left")}</Text>
              <Text>{"  "}</Text>
              <Text color={TOOL_COLORS.codex}>
                {pad(codexTokens > 0 ? formatTokens(codexTokens) : "-", COL.codex)}
              </Text>
              <Text>{"  "}</Text>
              <Text color={TOOL_COLORS.claude}>
                {pad(claudeTokens > 0 ? formatTokens(claudeTokens) : "-", COL.claude)}
              </Text>
              <Text>{"  "}</Text>
              <Text bold>{pad(formatTokens(p.combined.totalTokens), COL.total)}</Text>
              {bar ? <Text color="green">{" " + bar}</Text> : null}
            </Text>
            {/* Sub row: path + sessions + last active */}
            <Text dimColor>
              {"  " + shortPath}
              {"  "}
              {p.sessionCount} sess
              {"  "}
              {formatDate(p.lastActive)}
            </Text>
          </Box>
        );
      })}

      {/* Footer */}
      <Box marginTop={1}>
        <Text dimColor>
          {`  ${projects.length} project${projects.length !== 1 ? "s" : ""}  |  Grand total: ${formatNumber(
            projects.reduce((sum, p) => sum + p.combined.totalTokens, 0)
          )} tokens`}
        </Text>
      </Box>
    </Box>
  );
}