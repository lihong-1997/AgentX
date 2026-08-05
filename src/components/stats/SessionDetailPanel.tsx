import { useMemo } from "react";
import { Box, Text } from "ink";
import { TOOL_COLORS } from "../../stats/types";
import type { SessionStat } from "../../stats/types";
import {
  displayWidth,
  formatNumber,
  formatDate,
  formatTokens,
  padWidth,
  truncateWidth,
} from "../../stats/format";
import DashboardHeader from "./DashboardHeader";

interface SessionDetailPanelProps {
  sessions: SessionStat[];
  projectName: string;
  projectPath: string;
  cursor: number;
  scrollOffset: number;
  visibleCount: number;
  machineCount: number;
  width: number;
}

const TOOL_WIDTH = 6;
const MODEL_WIDTH = 14;
const TOKEN_WIDTH = 8;
const DATE_WIDTH = 11;

function sessionLabel(session: SessionStat): string {
  const title = session.title?.trim() ?? "";
  if (title && title !== session.sessionId) return title;
  return `${session.sessionId.slice(0, 8)}…`;
}

/** Full-screen, selectable session breakdown for a project. */
export default function SessionDetailPanel({
  sessions,
  projectName,
  projectPath,
  cursor,
  scrollOffset,
  visibleCount,
  machineCount,
  width,
}: SessionDetailPanelProps) {
  const totalTokens = useMemo(
    () => sessions.reduce((sum, session) => sum + session.usage.totalTokens, 0),
    [sessions]
  );
  const innerWidth = Math.max(20, width - 4);
  const showModel = innerWidth >= 64;
  const showDate = innerWidth >= 46;

  let fixedWidth = 2 + 2 + TOOL_WIDTH + 2 + TOKEN_WIDTH;
  if (showModel) fixedWidth += 2 + MODEL_WIDTH;
  if (showDate) fixedWidth += 2 + DATE_WIDTH;
  const titleWidth = Math.max(8, innerWidth - fixedWidth);

  const visible = sessions.slice(scrollOffset, scrollOffset + visibleCount);
  const firstVisible = sessions.length > 0 ? scrollOffset + 1 : 0;
  const lastVisible = Math.min(scrollOffset + visibleCount, sessions.length);
  const selectedSession = sessions[cursor];

  const selectedDetail = selectedSession
    ? [
        `IN ${formatTokens(selectedSession.usage.inputTokens)}`,
        selectedSession.usage.cachedTokens > 0
          ? `CACHE ${formatTokens(selectedSession.usage.cachedTokens)}`
          : null,
        `OUT ${formatTokens(selectedSession.usage.outputTokens)}`,
        selectedSession.usage.reasoningTokens > 0
          ? `REASON ${formatTokens(selectedSession.usage.reasoningTokens)}`
          : null,
        machineCount > 1 ? `@ ${selectedSession.machineName}` : null,
      ]
        .filter((part): part is string => part !== null)
        .join("  ·  ")
    : "No session selected";
  const footerHint =
    innerWidth >= 52
      ? "↑↓ move   PgUp/PgDn page   Esc back   q quit"
      : "↑↓ move   Esc back   q quit";
  const projectMeta =
    width >= 52
      ? `${sessions.length} session${sessions.length === 1 ? "" : "s"} · ${formatNumber(totalTokens)} tokens`
      : `${sessions.length} sess · ${formatTokens(totalTokens)}`;
  const projectNameWidth = Math.max(
    8,
    width - displayWidth(projectMeta) - 1
  );

  return (
    <Box flexDirection="column" paddingX={1} paddingY={0}>
      <DashboardHeader section="SESSION DETAILS" width={width} />

      <Box width={width} justifyContent="space-between" marginTop={1}>
        <Text color="yellow" bold>
          {truncateWidth(projectName, projectNameWidth)}
        </Text>
        <Text dimColor>{projectMeta}</Text>
      </Box>
      <Text dimColor wrap="truncate-end">{projectPath}</Text>

      <Box
        width={width}
        flexDirection="column"
        borderStyle="round"
        borderColor="gray"
        paddingX={1}
        marginTop={1}
      >
        <Box justifyContent="space-between">
          <Text color="yellow" bold>{"SESSIONS"}</Text>
          <Text dimColor>{`${firstVisible}–${lastVisible} OF ${sessions.length}`}</Text>
        </Box>

        <Text dimColor>
          <Text>{"  "}</Text>
          <Text>{padWidth("Session", titleWidth, "left")}</Text>
          <Text>{"  "}</Text>
          <Text>{padWidth("Tool", TOOL_WIDTH)}</Text>
          {showModel ? (
            <>
              <Text>{"  "}</Text>
              <Text>{padWidth("Model", MODEL_WIDTH, "left")}</Text>
            </>
          ) : null}
          <Text>{"  "}</Text>
          <Text>{padWidth("Total", TOKEN_WIDTH)}</Text>
          {showDate ? (
            <>
              <Text>{"  "}</Text>
              <Text>{padWidth("Last Active", DATE_WIDTH)}</Text>
            </>
          ) : null}
        </Text>
        <Text dimColor>{"─".repeat(innerWidth)}</Text>

        {visible.length === 0 ? (
          <Text dimColor italic>{"  No sessions found."}</Text>
        ) : (
          visible.map((session, index) => {
            const isSelected = scrollOffset + index === cursor;
            const label = padWidth(
              truncateWidth(sessionLabel(session), titleWidth),
              titleWidth,
              "left"
            );
            const model = padWidth(
              truncateWidth(session.model || "–", MODEL_WIDTH),
              MODEL_WIDTH,
              "left"
            );

            return (
              <Text key={`${session.tool}:${session.sessionId}`}>
                <Text color={isSelected ? "yellow" : "gray"} bold={isSelected}>
                  {isSelected ? "› " : "  "}
                </Text>
                <Text color={isSelected ? "yellow" : "white"} bold={isSelected}>
                  {label}
                </Text>
                <Text>{"  "}</Text>
                <Text color={TOOL_COLORS[session.tool]}>
                  {padWidth(session.tool, TOOL_WIDTH)}
                </Text>
                {showModel ? (
                  <>
                    <Text>{"  "}</Text>
                    <Text dimColor>{model}</Text>
                  </>
                ) : null}
                <Text>{"  "}</Text>
                <Text bold>
                  {padWidth(formatTokens(session.usage.totalTokens), TOKEN_WIDTH)}
                </Text>
                {showDate ? (
                  <>
                    <Text>{"  "}</Text>
                    <Text dimColor>
                      {padWidth(formatDate(session.updatedAt), DATE_WIDTH)}
                    </Text>
                  </>
                ) : null}
              </Text>
            );
          })
        )}

        <Box marginTop={1}>
          <Text dimColor wrap="truncate-end">
            {`  ${truncateWidth(selectedDetail, Math.max(1, innerWidth - 2))}`}
          </Text>
        </Box>
        <Text dimColor>{`  ${footerHint}`}</Text>
      </Box>
    </Box>
  );
}
