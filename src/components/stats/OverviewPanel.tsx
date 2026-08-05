import { Box, Text } from "ink";
import { TOOL_COLORS } from "../../stats/types";
import type { OverviewStat } from "../../stats/types";
import { formatTokens } from "../../stats/format";

interface OverviewPanelProps {
  stats: OverviewStat;
  width: number;
}

/** Responsive headline metrics and tool usage split. */
export default function OverviewPanel({ stats, width }: OverviewPanelProps) {
  const total = stats.combined.totalTokens;
  const codexTokens = stats.byTool.codex?.usage.totalTokens ?? 0;
  const claudeTokens = stats.byTool.claude?.usage.totalTokens ?? 0;
  const innerWidth = Math.max(20, width - 4);
  const showSessions = innerWidth >= 36;
  const showProjects = innerWidth >= 42;
  const showMachines = innerWidth >= 58;
  const useCompactLegend = innerWidth < 41;
  const barWidth = useCompactLegend
    ? Math.max(4, innerWidth - 20)
    : Math.max(8, Math.min(48, innerWidth - 33));

  let codexSegment =
    total > 0 ? Math.round((codexTokens / total) * barWidth) : 0;
  if (codexTokens > 0 && claudeTokens > 0) {
    codexSegment = Math.max(1, Math.min(barWidth - 1, codexSegment));
  }
  const claudeSegment = Math.max(0, barWidth - codexSegment);

  return (
    <Box
      width={width}
      flexDirection="column"
      borderStyle="round"
      borderColor="gray"
      paddingX={1}
    >
      <Box justifyContent="space-between">
        <Text color="yellow" bold>{"OVERVIEW"}</Text>
        <Text>
          <Text dimColor>{"TOKENS "}</Text>
          <Text bold>{formatTokens(total)}</Text>
        </Text>
        {showSessions ? (
          <Text>
            <Text dimColor>{"SESSIONS "}</Text>
            <Text bold>{stats.totalSessions}</Text>
          </Text>
        ) : null}
        {showProjects ? (
          <Text>
            <Text dimColor>{"PROJECTS "}</Text>
            <Text bold>{stats.totalProjects}</Text>
          </Text>
        ) : null}
        {showMachines ? (
          <Text>
            <Text dimColor>{"MACHINES "}</Text>
            <Text bold>{stats.byMachine.length}</Text>
          </Text>
        ) : null}
      </Box>

      <Text>
        <Text color={TOOL_COLORS.codex}>{"█".repeat(codexSegment)}</Text>
        <Text color={TOOL_COLORS.claude}>{"█".repeat(claudeSegment)}</Text>
        <Text>{"  "}</Text>
        <Text color={TOOL_COLORS.codex} bold>
          {useCompactLegend ? "● " : "● CODEX "}
        </Text>
        <Text>{formatTokens(codexTokens).padStart(6)}</Text>
        <Text>{"  "}</Text>
        <Text color={TOOL_COLORS.claude} bold>
          {useCompactLegend ? "● " : "● CLAUDE "}
        </Text>
        <Text>{formatTokens(claudeTokens).padStart(6)}</Text>
      </Text>
    </Box>
  );
}
