import { Box, Text } from "ink";
import { TOOL_COLORS } from "../../stats/types";
import type { OverviewStat, ToolName } from "../../stats/types";
import { formatNumber } from "../../stats/format";
import Bar from "./Bar";

const TOOLS: ToolName[] = ["codex", "claude"];

interface OverviewPanelProps {
  stats: OverviewStat;
}

/** Top-level summary: per-tool totals with bar charts + grand total. */
export default function OverviewPanel({ stats }: OverviewPanelProps) {
  const maxTokens = Math.max(
    stats.combined.totalTokens,
    ...Object.values(stats.byTool).map((t) => t?.usage.totalTokens || 0),
    1
  );

  return (
    <Box flexDirection="column" borderStyle="round" borderColor="gray" paddingX={1}>
      <Box marginBottom={1}>
        <Text bold color="yellow">
          {" Overview "}
        </Text>
      </Box>

      {TOOLS.map((tool) => {
        const toolStat = stats.byTool[tool];
        if (!toolStat) {
          return (
            <Box key={tool}>
              <Text bold color={TOOL_COLORS[tool]}>
                {tool.padEnd(8)}
              </Text>
              <Text dimColor italic>
                {"  (not detected)"}
              </Text>
            </Box>
          );
        }
        return (
          <Bar
            key={tool}
            label={tool}
            value={toolStat.usage.totalTokens}
            max={maxTokens}
            color={TOOL_COLORS[tool]}
          />
        );
      })}

      <Text dimColor>{"\u2500".repeat(48)}</Text>

      <Bar
        label="total"
        value={stats.combined.totalTokens}
        max={maxTokens}
        color="white"
      />

      <Box marginTop={1}>
        <Text dimColor>
          {`  Sessions: `}
          <Text bold>{stats.totalSessions}</Text>
          {`   Projects: `}
          <Text bold>{stats.totalProjects}</Text>
        </Text>
      </Box>

      {/* Detailed breakdown */}
      <Box marginTop={1} flexDirection="column">
        <Text dimColor>{"  Breakdown:"}</Text>
        {TOOLS.map((tool) => {
          const ts = stats.byTool[tool];
          if (!ts) return null;
          const u = ts.usage;
          return (
            <Text key={tool} color={TOOL_COLORS[tool]}>
              {`  ${tool.padEnd(7)} in: ${formatNumber(u.inputTokens)}  cached: ${formatNumber(u.cachedTokens)}  out: ${formatNumber(u.outputTokens)}`}
            </Text>
          );
        })}
      </Box>
    </Box>
  );
}