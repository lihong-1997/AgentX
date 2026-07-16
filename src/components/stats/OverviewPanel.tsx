import { Box, Text } from "ink";
import { TOOL_COLORS } from "../../stats/types";
import type { OverviewStat } from "../../stats/types";
import { formatTokens } from "../../stats/format";

interface OverviewPanelProps {
  stats: OverviewStat;
  /**
   * Outer panel width (border + padding included).  When set, the bar scales
   * to fit so the panel can share a row with the logo banner on wide
   * terminals.
   */
  width?: number;
}

/**
 * Compact top-level summary: a single total bar split into per-tool colored
 * segments (proportional to usage), with a one-line breakdown underneath.
 * The exact grand total is shown in the By Project footer.
 */
export default function OverviewPanel({ stats, width }: OverviewPanelProps) {
  const total = stats.combined.totalTokens;
  const codexTok = stats.byTool.codex?.usage.totalTokens ?? 0;
  const claudeTok = stats.byTool.claude?.usage.totalTokens ?? 0;

  // Inner content width = outer width minus border (2) and padding (2).
  // Bar overhead: label(8) + space(1) + value(8).
  const inner = width ? Math.max(24, width - 4) : null;
  const barWidth = inner ? Math.max(10, inner - 17) : 24;

  // Split the bar into per-tool colored segments (proportional to usage).
  const codexSeg = total > 0 ? Math.round((codexTok / total) * barWidth) : 0;
  const claudeSeg = Math.max(0, barWidth - codexSeg);

  return (
    <Box flexDirection="column" borderStyle="round" borderColor="gray" paddingX={1}>
      <Box marginBottom={1}>
        <Text bold color="yellow">
          {" Overview "}
        </Text>
      </Box>

      {/* Single total bar, segmented by tool color */}
      <Text>
        <Text bold color="white">
          {"total".padEnd(8)}
        </Text>
        <Text color={TOOL_COLORS.codex}>{"\u2588".repeat(codexSeg)}</Text>
        <Text color={TOOL_COLORS.claude}>{"\u2588".repeat(claudeSeg)}</Text>
        <Text> </Text>
        <Text bold>{formatTokens(total).padStart(8)}</Text>
      </Text>

      {/* One-line per-tool usage */}
      <Box marginTop={1}>
        <Text color={TOOL_COLORS.codex}>{`  codex ${formatTokens(codexTok)}`}</Text>
        <Text dimColor>{"  \u00b7  "}</Text>
        <Text color={TOOL_COLORS.claude}>{`claude ${formatTokens(claudeTok)}`}</Text>
      </Box>

      <Box marginTop={1}>
        <Text dimColor>
          {`  Sessions: `}
          <Text bold>{stats.totalSessions}</Text>
          {`   Projects: `}
          <Text bold>{stats.totalProjects}</Text>
        </Text>
      </Box>
    </Box>
  );
}