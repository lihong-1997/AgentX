import { useMemo } from "react";
import { Box, Text } from "ink";
import { TOOL_COLORS } from "../../stats/types";
import type { SessionStat } from "../../stats/types";
import {
  formatTokens,
  formatNumber,
  formatDate,
  truncateWidth,
  padWidth,
} from "../../stats/format";
import { VERSION } from "../../version";

interface SessionDetailPanelProps {
  sessions: SessionStat[];
  projectName: string;
  projectPath: string;
  scrollOffset: number;
  visibleCount: number;
  machineCount: number;
}

/** Column widths for the session table. */
const COL = {
  title: 28,
  tool: 6,
  total: 9,
  date: 11,
  model: 16,
};

const SEP_LEN = 2 + COL.title + 2 + COL.tool + 2 + COL.total + 2 + COL.date;

/**
 * Derive a human-readable label for a session.
 *
 * Codex sessions have a real `title` from the threads table.  Claude
 * sessions set `title = sessionId` (a UUID), which isn't useful, so we
 * fall back to the first 8 chars of the sessionId in that case.
 */
function sessionLabel(s: SessionStat): string {
  const t = s.title?.trim() ?? "";
  if (t && t !== s.sessionId) return t;
  return s.sessionId.slice(0, 8) + "\u2026";
}

/** Full-screen per-session breakdown for a single project. */
export default function SessionDetailPanel({
  sessions,
  projectName,
  projectPath,
  scrollOffset,
  visibleCount,
  machineCount,
}: SessionDetailPanelProps) {
  const showMachine = machineCount > 1;
  const totalTokens = useMemo(
    () => sessions.reduce((sum, s) => sum + s.usage.totalTokens, 0),
    [sessions]
  );
  const visible = sessions.slice(scrollOffset, scrollOffset + visibleCount);
  const lastIdx = Math.min(scrollOffset + visibleCount, sessions.length);

  return (
    <Box flexDirection="column" paddingX={1} paddingY={0}>
      {/* Header */}
      <Box justifyContent="space-between" marginBottom={1}>
        <Text color="cyan" bold>
          {"\u25c8 Session Details"}
        </Text>
        <Text dimColor>{"v" + VERSION}</Text>
      </Box>

      <Box marginBottom={1}>
        <Text bold color="yellow">{projectName}</Text>
        <Text dimColor>{"  " + projectPath}</Text>
      </Box>
      <Box marginBottom={1}>
        <Text dimColor>
          {`${sessions.length} session${sessions.length !== 1 ? "s" : ""}  |  ${formatNumber(totalTokens)} tokens total`}
        </Text>
      </Box>

      <Box flexDirection="column" borderStyle="round" borderColor="gray" paddingX={1}>
        <Box marginBottom={1}>
          <Text bold color="yellow">{" Sessions "}</Text>
        </Box>

        {/* Column header */}
        <Text dimColor>
          <Text>{"  "}</Text>
          <Text>{padWidth("Session", COL.title, "left")}</Text>
          <Text>{"  "}</Text>
          <Text>{padWidth("Tool", COL.tool)}</Text>
          <Text>{"  "}</Text>
          <Text>{padWidth("Total", COL.total)}</Text>
          <Text>{"  "}</Text>
          <Text>{padWidth("Last Active", COL.date)}</Text>
        </Text>
        <Text dimColor>{"  " + "\u2500".repeat(SEP_LEN)}</Text>

        {/* Session rows */}
        {visible.length === 0 ? (
          <Text dimColor italic>{"  No sessions found."}</Text>
        ) : (
          visible.map((s) => {
            const label = truncateWidth(sessionLabel(s), COL.title);
            const model = s.model ? truncateWidth(s.model, COL.model) : "-";
            const date = formatDate(s.updatedAt);

            // Build the dim sub-line adaptively.
            const subParts: string[] = [padWidth(model, COL.model, "left")];
            subParts.push(`in: ${formatTokens(s.usage.inputTokens)}`);
            if (s.usage.cachedTokens > 0)
              subParts.push(`cached: ${formatTokens(s.usage.cachedTokens)}`);
            subParts.push(`out: ${formatTokens(s.usage.outputTokens)}`);
            if (s.usage.reasoningTokens > 0)
              subParts.push(
                `reasoning: ${formatTokens(s.usage.reasoningTokens)}`
              );
            if (showMachine)
              subParts.push(`@ ${truncateWidth(s.machineName, 14)}`);

            return (
              <Box key={`${s.tool}:${s.sessionId}`} flexDirection="column">
                <Text>
                  <Text>{"  "}</Text>
                  <Text bold color="white">{padWidth(label, COL.title, "left")}</Text>
                  <Text>{"  "}</Text>
                  <Text color={TOOL_COLORS[s.tool]}>
                    {padWidth(s.tool, COL.tool)}
                  </Text>
                  <Text>{"  "}</Text>
                  <Text bold>{padWidth(formatTokens(s.usage.totalTokens), COL.total)}</Text>
                  <Text>{"  "}</Text>
                  <Text dimColor>{padWidth(date, COL.date)}</Text>
                </Text>
                <Text dimColor>{"  " + subParts.join("  ")}</Text>
              </Box>
            );
          })
        )}

        {/* Footer */}
        <Box marginTop={1}>
          <Text dimColor>
            {sessions.length > visibleCount
              ? `  Showing ${scrollOffset + 1}-${lastIdx} of ${sessions.length}  |  `
              : "  "}
            {"["}
            <Text bold>{"\u2191\u2193"}</Text>
            {" scroll]  ["}
            <Text bold>Esc</Text>
            {" back]  ["}
            <Text bold>q</Text>
            {" quit]"}
          </Text>
        </Box>
      </Box>
    </Box>
  );
}