import { useCallback, useEffect, useMemo, useState } from "react";
import { Box, Text, useApp, useInput } from "ink";
import type { OverviewStat, SessionStat } from "../../stats/types";
import { collectLocalStats, aggregateSessions } from "../../stats/aggregator";
import { displayWidth } from "../../stats/format";
import { fetchRemoteSessions } from "../../sync/fetch";
import { mergeSessions } from "../../sync/merge";
import { getSupabaseConfig, hasLocalSession } from "../../supabase/client";
import DashboardHeader from "./DashboardHeader";
import OverviewPanel from "./OverviewPanel";
import ProjectTable from "./ProjectTable";
import MachinePanel from "./MachinePanel";
import SessionDetailPanel from "./SessionDetailPanel";
import { useListNavigation, useTerminalSize } from "./useListNavigation";

interface StatsState {
  stats: OverviewStat;
  sessions: SessionStat[];
  mode: "cloud" | "local";
  warning: string | null;
}

const WIDE_LAYOUT_THRESHOLD = 110;
const MAX_VISIBLE_MACHINES = 3;
/** Header, overview, project table chrome, spacing, and global footer. */
const BASE_OVERVIEW_RESERVED_LINES = 15;
/** Header, project context, table chrome, selected detail, and footer. */
const DETAIL_RESERVED_LINES = 13;

export default function StatsView() {
  const [state, setState] = useState<StatsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [canLogin] = useState(
    () => !!getSupabaseConfig() && !hasLocalSession()
  );
  const [view, setView] = useState<"overview" | "detail">("overview");
  const [detailProjectPath, setDetailProjectPath] = useState<string | null>(null);
  const { exit } = useApp();
  const { rows: terminalRows, columns: terminalColumns } = useTerminalSize();
  const contentWidth = Math.max(32, terminalColumns - 2);
  const useWideLayout = contentWidth >= WIDE_LAYOUT_THRESHOLD - 2;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const useCloud = getSupabaseConfig() && hasLocalSession();
      const localPromise = collectLocalStats();
      const remotePromise = useCloud
        ? fetchRemoteSessions().then(
            (result) => ({ ok: true as const, value: result }),
            (remoteError) => ({ ok: false as const, error: remoteError })
          )
        : Promise.resolve(null);

      const [local, remoteResult] = await Promise.all([
        localPromise,
        remotePromise,
      ]);

      let remote: SessionStat[] = [];
      let mode: "cloud" | "local" = "local";
      let warning: string | null = null;

      if (remoteResult) {
        if (remoteResult.ok) {
          remote = remoteResult.value;
          mode = "cloud";
        } else {
          warning = `Cloud sync unavailable: ${
            remoteResult.error instanceof Error
              ? remoteResult.error.message
              : String(remoteResult.error)
          }. Showing local data only.`;
        }
      }

      const merged = mergeSessions(local, remote);
      setState({
        stats: aggregateSessions(merged),
        sessions: merged,
        mode,
        warning,
      });
    } catch (collectionError) {
      setError(
        collectionError instanceof Error
          ? collectionError.message
          : String(collectionError)
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const projects = state?.stats.projects ?? [];
  const machineCount = state?.stats.byMachine.length ?? 0;
  const visibleMachineCount = Math.min(
    machineCount,
    MAX_VISIBLE_MACHINES
  );
  const machineSectionLines =
    !useWideLayout && visibleMachineCount > 0 ? visibleMachineCount + 4 : 0;
  const warningLines = state?.warning
    ? 1 +
      Math.max(
        1,
        Math.ceil((displayWidth(state.warning) + 2) / contentWidth)
      )
    : 0;
  const projectVisibleCount = Math.max(
    1,
    terminalRows -
      BASE_OVERVIEW_RESERVED_LINES -
      machineSectionLines -
      warningLines
  );
  const projectNavigation = useListNavigation(
    projects.length,
    projectVisibleCount
  );

  const detailSessions = useMemo(() => {
    if (!state || !detailProjectPath) return [];
    return state.sessions
      .filter((session) => session.projectPath === detailProjectPath)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [state, detailProjectPath]);
  const sessionVisibleCount = Math.max(
    1,
    terminalRows - DETAIL_RESERVED_LINES
  );
  const sessionNavigation = useListNavigation(
    detailSessions.length,
    sessionVisibleCount
  );

  useEffect(() => {
    if (view !== "detail" || !state || !detailProjectPath) return;
    if (
      !state.stats.projects.some(
        (project) => project.projectPath === detailProjectPath
      )
    ) {
      setView("overview");
      setDetailProjectPath(null);
    }
  }, [view, state, detailProjectPath]);

  useInput((input: string, key) => {
    if (view === "overview") {
      if (input === "q" || input === "\u0003") {
        exit();
      } else if (input === "r") {
        refresh();
      } else if (key.upArrow) {
        projectNavigation.move(-1);
      } else if (key.downArrow) {
        projectNavigation.move(1);
      } else if (key.pageUp) {
        projectNavigation.move(-projectVisibleCount);
      } else if (key.pageDown) {
        projectNavigation.move(projectVisibleCount);
      } else if (key.return) {
        const project = projects[projectNavigation.cursor];
        if (project) {
          setDetailProjectPath(project.projectPath);
          sessionNavigation.reset();
          setView("detail");
        }
      }
      return;
    }

    if (input === "q" || input === "\u0003") {
      exit();
    } else if (input === "r") {
      refresh();
    } else if (key.escape || key.backspace || key.delete) {
      setView("overview");
    } else if (key.upArrow) {
      sessionNavigation.move(-1);
    } else if (key.downArrow) {
      sessionNavigation.move(1);
    } else if (key.pageUp) {
      sessionNavigation.move(-sessionVisibleCount);
    } else if (key.pageDown) {
      sessionNavigation.move(sessionVisibleCount);
    }
  });

  if (loading) {
    return (
      <Box flexDirection="column" paddingX={1}>
        <DashboardHeader
          section="USAGE DASHBOARD"
          width={contentWidth}
          status="SCANNING"
        />
        <Box
          width={contentWidth}
          borderStyle="round"
          borderColor="cyan"
          paddingX={1}
          paddingY={1}
          marginTop={1}
        >
          <Text>
            <Text color="cyan" bold>{"◌ "}</Text>
            <Text>Collecting Codex and Claude usage data…</Text>
          </Text>
        </Box>
      </Box>
    );
  }

  if (error) {
    return (
      <Box flexDirection="column" paddingX={1}>
        <DashboardHeader
          section="USAGE DASHBOARD"
          width={contentWidth}
          status="COLLECTOR ERROR"
          statusColor="yellow"
        />
        <Box
          width={contentWidth}
          flexDirection="column"
          borderStyle="round"
          borderColor="red"
          paddingX={1}
          paddingY={1}
          marginTop={1}
        >
          <Text color="red" bold>{"Unable to collect usage data"}</Text>
          <Text dimColor>{error}</Text>
          <Box marginTop={1}>
            <Text dimColor>{"r retry   q quit"}</Text>
          </Box>
        </Box>
      </Box>
    );
  }

  if (!state || state.stats.totalSessions === 0) {
    return (
      <Box flexDirection="column" paddingX={1}>
        <DashboardHeader
          section="USAGE DASHBOARD"
          width={contentWidth}
          status="NO DATA"
          statusColor="yellow"
        />
        <Box
          width={contentWidth}
          flexDirection="column"
          borderStyle="round"
          borderColor="gray"
          paddingX={1}
          paddingY={1}
          marginTop={1}
        >
          <Text color="yellow" bold>{"No usage data found"}</Text>
          <Text dimColor>
            Make sure Codex (~/.codex) or Claude Code (~/.claude) has been used
            on this machine.
          </Text>
          {state?.mode === "local" && canLogin ? (
            <Box marginTop={1}>
              <Text dimColor>
                Tip: run <Text bold>agentx login</Text> and then{" "}
                <Text bold>agentx sync</Text> to combine multiple machines.
              </Text>
            </Box>
          ) : null}
          <Box marginTop={1}>
            <Text dimColor>{"r refresh   q quit"}</Text>
          </Box>
        </Box>
      </Box>
    );
  }

  if (view === "detail" && detailProjectPath) {
    const project = state.stats.projects.find(
      (candidate) => candidate.projectPath === detailProjectPath
    );
    if (project) {
      return (
        <SessionDetailPanel
          sessions={detailSessions}
          projectName={project.projectName}
          projectPath={detailProjectPath}
          cursor={sessionNavigation.cursor}
          scrollOffset={sessionNavigation.scrollTop}
          visibleCount={sessionVisibleCount}
          machineCount={state.stats.byMachine.length}
          width={contentWidth}
        />
      );
    }
  }

  const { stats, mode, warning } = state;
  const status =
    mode === "cloud"
      ? `CLOUD · ${machineCount} MACHINE${machineCount === 1 ? "" : "S"}`
      : "LOCAL DATA";
  const machinePanelWidth = Math.min(
    40,
    Math.max(32, Math.floor(contentWidth * 0.32))
  );
  const projectPanelWidth = contentWidth - machinePanelWidth - 1;

  return (
    <Box flexDirection="column" paddingX={1} paddingY={0}>
      <DashboardHeader
        section="USAGE DASHBOARD"
        width={contentWidth}
        status={status}
        statusColor={mode === "cloud" ? "green" : "cyan"}
      />

      <Box marginTop={1}>
        <OverviewPanel stats={stats} width={contentWidth} />
      </Box>

      {warning ? (
        <Box width={contentWidth} marginTop={1}>
          <Text color="yellow">{`! ${warning}`}</Text>
        </Box>
      ) : null}

      {useWideLayout ? (
        <Box
          width={contentWidth}
          flexDirection="row"
          alignItems="flex-start"
          marginTop={1}
        >
          <ProjectTable
            projects={stats.projects}
            cursor={projectNavigation.cursor}
            scrollOffset={projectNavigation.scrollTop}
            visibleCount={projectVisibleCount}
            width={projectPanelWidth}
          />
          <Box width={1} />
          <MachinePanel
            machines={stats.byMachine}
            width={machinePanelWidth}
            maxVisible={MAX_VISIBLE_MACHINES}
          />
        </Box>
      ) : (
        <>
          <Box marginTop={1}>
            <MachinePanel
              machines={stats.byMachine}
              width={contentWidth}
              maxVisible={MAX_VISIBLE_MACHINES}
            />
          </Box>
          <Box marginTop={1}>
            <ProjectTable
              projects={stats.projects}
              cursor={projectNavigation.cursor}
              scrollOffset={projectNavigation.scrollTop}
              visibleCount={projectVisibleCount}
              width={contentWidth}
            />
          </Box>
        </>
      )}

      <Box width={contentWidth} justifyContent="space-between" marginTop={1}>
        {contentWidth >= 54 ? (
          <>
            <Text dimColor>
              <Text bold>{"↑↓"}</Text>
              {" navigate   "}
              <Text bold>{"↵"}</Text>
              {" open"}
            </Text>
            <Text dimColor>
              <Text bold>{"r"}</Text>
              {" refresh   "}
              <Text bold>{"q"}</Text>
              {" quit"}
            </Text>
          </>
        ) : (
          <Text dimColor>{"↑↓ move   ↵ open   r refresh   q quit"}</Text>
        )}
      </Box>
    </Box>
  );
}
