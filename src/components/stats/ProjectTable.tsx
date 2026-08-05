import { Box, Text } from "ink";
import { TOOL_COLORS } from "../../stats/types";
import type { ProjectStat } from "../../stats/types";
import {
  displayWidth,
  formatDate,
  formatTokens,
  padWidth,
  truncateWidth,
} from "../../stats/format";

interface ProjectTableProps {
  projects: ProjectStat[];
  cursor: number;
  scrollOffset: number;
  visibleCount: number;
  width: number;
}

const VALUE_WIDTH = 8;
const SESSION_WIDTH = 7;
const DATE_WIDTH = 11;

/** Responsive per-project table with a compact selection preview. */
export default function ProjectTable({
  projects,
  cursor,
  scrollOffset,
  visibleCount,
  width,
}: ProjectTableProps) {
  if (projects.length === 0) {
    return (
      <Box
        width={width}
        borderStyle="round"
        borderColor="gray"
        paddingX={1}
        paddingY={1}
      >
        <Text dimColor italic>No project data found.</Text>
      </Box>
    );
  }

  const innerWidth = Math.max(20, width - 4);
  const showToolColumns = innerWidth >= 68;
  const showSessions = innerWidth >= 52;
  const showDate = innerWidth >= 42;

  let fixedWidth = 2 + 2 + VALUE_WIDTH;
  if (showToolColumns) fixedWidth += 2 + VALUE_WIDTH + 2 + VALUE_WIDTH;
  if (showSessions) fixedWidth += 2 + SESSION_WIDTH;
  if (showDate) fixedWidth += 2 + DATE_WIDTH;
  const nameWidth = Math.max(8, innerWidth - fixedWidth);

  const visible = projects.slice(scrollOffset, scrollOffset + visibleCount);
  const firstVisible = projects.length > 0 ? scrollOffset + 1 : 0;
  const lastVisible = Math.min(scrollOffset + visibleCount, projects.length);
  const rangeLabel = `${firstVisible}–${lastVisible} of ${projects.length}`;
  const selectedProject = projects[cursor];
  const pathWidth = Math.max(0, innerWidth - displayWidth(rangeLabel) - 3);
  const selectedPath = selectedProject
    ? truncateWidth(selectedProject.projectPath, pathWidth)
    : "";

  return (
    <Box
      width={width}
      flexDirection="column"
      borderStyle="round"
      borderColor="gray"
      paddingX={1}
    >
      <Box justifyContent="space-between">
        <Text color="yellow" bold>{"PROJECTS"}</Text>
        <Text dimColor>
          {innerWidth >= 36
            ? `${projects.length} · SORTED BY TOKENS`
            : String(projects.length)}
        </Text>
      </Box>

      <Text dimColor>
        <Text>{"  "}</Text>
        <Text>{padWidth("Project", nameWidth, "left")}</Text>
        {showToolColumns ? (
          <>
            <Text>{"  "}</Text>
            <Text>{padWidth("Codex", VALUE_WIDTH)}</Text>
            <Text>{"  "}</Text>
            <Text>{padWidth("Claude", VALUE_WIDTH)}</Text>
          </>
        ) : null}
        <Text>{"  "}</Text>
        <Text>{padWidth("Total", VALUE_WIDTH)}</Text>
        {showSessions ? (
          <>
            <Text>{"  "}</Text>
            <Text>{padWidth("Sess", SESSION_WIDTH)}</Text>
          </>
        ) : null}
        {showDate ? (
          <>
            <Text>{"  "}</Text>
            <Text>{padWidth("Last Active", DATE_WIDTH)}</Text>
          </>
        ) : null}
      </Text>
      <Text dimColor>{"─".repeat(innerWidth)}</Text>

      {visible.map((project, index) => {
        const isSelected = scrollOffset + index === cursor;
        const codexTokens = project.byTool.codex?.usage.totalTokens ?? 0;
        const claudeTokens = project.byTool.claude?.usage.totalTokens ?? 0;
        const name = padWidth(
          truncateWidth(project.projectName, nameWidth),
          nameWidth,
          "left"
        );

        return (
          <Text key={project.projectPath}>
            <Text color={isSelected ? "yellow" : "gray"} bold={isSelected}>
              {isSelected ? "› " : "  "}
            </Text>
            <Text color={isSelected ? "yellow" : "white"} bold={isSelected}>
              {name}
            </Text>
            {showToolColumns ? (
              <>
                <Text>{"  "}</Text>
                <Text color={TOOL_COLORS.codex}>
                  {padWidth(
                    codexTokens > 0 ? formatTokens(codexTokens) : "–",
                    VALUE_WIDTH
                  )}
                </Text>
                <Text>{"  "}</Text>
                <Text color={TOOL_COLORS.claude}>
                  {padWidth(
                    claudeTokens > 0 ? formatTokens(claudeTokens) : "–",
                    VALUE_WIDTH
                  )}
                </Text>
              </>
            ) : null}
            <Text>{"  "}</Text>
            <Text bold>
              {padWidth(formatTokens(project.combined.totalTokens), VALUE_WIDTH)}
            </Text>
            {showSessions ? (
              <>
                <Text>{"  "}</Text>
                <Text dimColor>{padWidth(String(project.sessionCount), SESSION_WIDTH)}</Text>
              </>
            ) : null}
            {showDate ? (
              <>
                <Text>{"  "}</Text>
                <Text dimColor>{padWidth(formatDate(project.lastActive), DATE_WIDTH)}</Text>
              </>
            ) : null}
          </Text>
        );
      })}

      <Box justifyContent="space-between">
        <Text dimColor>{rangeLabel}</Text>
        <Text dimColor>{selectedPath}</Text>
      </Box>
    </Box>
  );
}
