import { useState, useEffect, useCallback, useMemo } from "react";
import { Box, Text, useApp, useInput } from "ink";
import type { OverviewStat, SessionStat } from "../../stats/types";
import { collectLocalStats, aggregateSessions } from "../../stats/aggregator";
import { fetchRemoteSessions } from "../../sync/fetch";
import { mergeSessions } from "../../sync/merge";
import { getSupabaseConfig, hasLocalSession } from "../../supabase/client";
import { VERSION } from "../../version";
import { LOGO } from "../../logo";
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

/** Estimated non-project lines in overview mode (header, panels, footer). */
const OVERVIEW_RESERVED_LINES = 30;
/** Estimated non-session lines in detail mode (header, table chrome, footer). */
const DETAIL_RESERVED_LINES = 14;
/** Each list item (project or session) occupies 2 terminal rows. */
const ROWS_PER_ITEM = 2;
/** Width reserved for the "X" logo (5 cols) plus a 2-column gap. */
const LOGO_COL_WIDTH = 7;
/** Terminal width at/above which the logo sits beside the Overview panel. */
const SIDE_BY_SIDE_THRESHOLD = 80;
/** Vertical rows consumed by the logo banner when stacked (5 art + 1 gap). */
const LOGO_BANNER_LINES = 6;
/** Centered logo banner; hoisted so it isn't recreated on every render. */
const LOGO_BANNER = (
  <Box flexDirection="column" alignItems="center" marginBottom={1}>
    <Text color="magenta" bold>{LOGO}</Text>
  </Box>
);

export default function StatsView() {
  const [state, setState] = useState<StatsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Login state can't change within the component lifecycle (login/logout
  // happens via CLI), so compute it once instead of doing file I/O per render.
  const [canLogin] = useState(
    () => !!getSupabaseConfig() && !hasLocalSession()
  );
  const [view, setView] = useState<"overview" | "detail">("overview");
  const [detailProjectPath, setDetailProjectPath] = useState<string | null>(null);
  const [sessionScroll, setSessionScroll] = useState(0);
  const { exit } = useApp();
  const { rows: termRows, columns: termCols } = useTerminalSize();
  // The logo sits beside the Overview panel on wide terminals; on narrow
  // ones it becomes a stacked banner that consumes extra vertical rows.
  const sideBySide = termCols >= SIDE_BY_SIDE_THRESHOLD;
  const logoBannerLines = sideBySide ? 0 : LOGO_BANNER_LINES;
  const overviewRows = Math.max(0, termRows - logoBannerLines);
  // Width for the Overview panel when sharing a row with the logo. The outer
  // column already has paddingX=1 on each side, hence the -2.
  const overviewWidth = Math.max(20, termCols - 2 - LOGO_COL_WIDTH);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Decide cloud usage up front (cheap sync checks), then start the
      // independent local-disk and network fetches concurrently and await
      // them together (async-parallel / async-cheap-condition-before-await).
      const useCloud = getSupabaseConfig() && hasLocalSession();

      const localPromise = collectLocalStats();
      // Remote errors are non-fatal (downgrade to local-only); capture them
      // as a settled result so they never become an unhandled rejection.
      const remotePromise = useCloud
        ? fetchRemoteSessions().then(
            (r) => ({ ok: true as const, value: r }),
            (e) => ({ ok: false as const, error: e })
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
      const stats = aggregateSessions(merged);
      setState({
        stats,
        sessions: merged,
        mode,
        warning,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // ── Navigation state (hooks must run before any early return) ───────
  const projects = state?.stats.projects ?? [];
  const projectVisibleCount = Math.max(
    3,
    Math.floor((overviewRows - OVERVIEW_RESERVED_LINES) / ROWS_PER_ITEM)
  );
  const projectNav = useListNavigation(projects.length, projectVisibleCount);

  const detailSessions = useMemo(() => {
    if (!state || !detailProjectPath) return [];
    return state.sessions
      .filter((s) => s.projectPath === detailProjectPath)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [state, detailProjectPath]);

  const sessionVisibleCount = Math.max(
    3,
    Math.floor((termRows - DETAIL_RESERVED_LINES) / ROWS_PER_ITEM)
  );
  const maxSessionScroll = Math.max(
    0,
    detailSessions.length - sessionVisibleCount
  );

  // Clamp session scroll when data or terminal size changes. Adjust during
  // render (using a stored previous value) instead of in an effect, to
  // avoid an extra render cycle (rerender-derived-state-no-effect).
  const [prevMaxSessionScroll, setPrevMaxSessionScroll] =
    useState(maxSessionScroll);
  if (maxSessionScroll !== prevMaxSessionScroll) {
    setPrevMaxSessionScroll(maxSessionScroll);
    setSessionScroll((s) => Math.min(s, maxSessionScroll));
  }

  // Auto-return to overview if the selected project disappears (e.g. after
  // a refresh that removed it).
  useEffect(() => {
    if (view !== "detail" || !state || !detailProjectPath) return;
    if (!state.stats.projects.some((p) => p.projectPath === detailProjectPath)) {
      setView("overview");
      setDetailProjectPath(null);
    }
  }, [view, state, detailProjectPath]);

  // ── Input handling (single useInput, dispatches by view) ────────────
  useInput((input: string, key) => {
    if (view === "overview") {
      if (input === "q" || input === "\u0003") {
        exit();
      } else if (input === "r") {
        refresh();
      } else if (key.upArrow) {
        projectNav.move(-1);
      } else if (key.downArrow) {
        projectNav.move(1);
      } else if (key.return) {
        const p = projects[projectNav.cursor];
        if (p) {
          setDetailProjectPath(p.projectPath);
          setSessionScroll(0);
          setView("detail");
        }
      }
    } else {
      // detail view
      if (input === "q" || input === "\u0003") {
        exit();
      } else if (key.escape || key.backspace || key.delete) {
        setView("overview");
      } else if (key.upArrow) {
        setSessionScroll((s) => Math.max(0, s - 1));
      } else if (key.downArrow) {
        setSessionScroll((s) => Math.min(maxSessionScroll, s + 1));
      } else if (key.pageUp) {
        setSessionScroll((s) => Math.max(0, s - sessionVisibleCount));
      } else if (key.pageDown) {
        setSessionScroll((s) =>
          Math.min(maxSessionScroll, s + sessionVisibleCount)
        );
      }
    }
  });

  // ── Render: loading ─────────────────────────────────────────────────
  if (loading) {
    return (
      <Box flexDirection="column" paddingX={1}>
        {LOGO_BANNER}
        <Text dimColor>Collecting token usage data...</Text>
      </Box>
    );
  }

  // ── Render: error ───────────────────────────────────────────────────
  if (error) {
    return (
      <Box flexDirection="column" paddingX={1}>
        {LOGO_BANNER}
        <Box marginBottom={1}>
          <Text color="red" bold>Error: {error}</Text>
        </Box>
        <Text dimColor>Press [r] to retry, [q] to quit.</Text>
      </Box>
    );
  }

  // ── Render: empty ───────────────────────────────────────────────────
  if (!state || state.stats.totalSessions === 0) {
    return (
      <Box flexDirection="column" paddingX={1}>
        {LOGO_BANNER}
        <Box marginBottom={1}>
          <Text dimColor italic>No token usage data found.</Text>
        </Box>
        <Text dimColor>
          Make sure Codex ({"~/.codex"}) or Claude Code ({"~/.claude"}) is
          installed and has been used.
        </Text>
        {state?.mode === "local" && canLogin ? (
          <Text dimColor>
            {"\n"}Tip: run {"agentx login"} then {"agentx sync"} to aggregate
            usage across your machines.
          </Text>
        ) : null}
        <Box marginTop={1}>
          <Text dimColor>Press [q] to quit.</Text>
        </Box>
      </Box>
    );
  }

  // ── Render: detail view (full-screen session breakdown) ─────────────
  if (view === "detail" && detailProjectPath) {
    const project = state.stats.projects.find(
      (p) => p.projectPath === detailProjectPath
    );
    if (project) {
      return (
        <SessionDetailPanel
          sessions={detailSessions}
          projectName={project.projectName}
          projectPath={detailProjectPath}
          scrollOffset={sessionScroll}
          visibleCount={sessionVisibleCount}
          machineCount={state.stats.byMachine.length}
        />
      );
    }
    // Project not found — fall through to overview (effect resets view).
  }

  // ── Render: overview ────────────────────────────────────────────────
  const { stats, mode, warning } = state;
  const machineCount = stats.byMachine.length;
  const modeLabel =
    mode === "cloud"
      ? `cloud \u00b7 ${machineCount} machine${machineCount !== 1 ? "s" : ""}`
      : "local only";

  return (
    <Box flexDirection="column" paddingX={1} paddingY={0}>
      {/* Logo banner + tool overview at the top (side by side when wide) */}
      {sideBySide ? (
        <Box flexDirection="row" marginBottom={1}>
          <Box
            width={LOGO_COL_WIDTH}
            flexDirection="column"
            justifyContent="center"
          >
            <Text color="magenta" bold>
              {LOGO}
            </Text>
          </Box>
          <Box width={overviewWidth} flexDirection="column">
            <OverviewPanel stats={stats} width={overviewWidth} />
          </Box>
        </Box>
      ) : (
        <Box flexDirection="column" marginBottom={1}>
          {LOGO_BANNER}
          <OverviewPanel stats={stats} />
        </Box>
      )}

      {/* Header: mode + version */}
      <Box justifyContent="space-between" marginBottom={1}>
        <Text color="cyan" bold>
          {modeLabel}
        </Text>
        <Text dimColor>{"v" + VERSION}</Text>
      </Box>

      {warning ? (
        <Box marginBottom={1}>
          <Text color="yellow">{warning}</Text>
        </Box>
      ) : null}

      {/* Per-machine overview */}
      <MachinePanel machines={stats.byMachine} />

      <Box height={1} />

      {/* Project table */}
      <ProjectTable
        projects={stats.projects}
        cursor={projectNav.cursor}
        scrollOffset={projectNav.scrollTop}
        visibleCount={projectVisibleCount}
      />

      {/* Footer */}
      <Box marginTop={1}>
        <Text dimColor>
          {"  ["}
          <Text bold>r</Text>
          {"efresh]  ["}
          <Text bold>q</Text>
          {"uit]"}
        </Text>
      </Box>
    </Box>
  );
}