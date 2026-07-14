import { useState, useEffect, useCallback } from "react";
import { Box, Text, useApp, useInput } from "ink";
import type { OverviewStat, SessionStat } from "../../stats/types";
import { collectLocalStats, aggregateSessions } from "../../stats/aggregator";
import { fetchRemoteSessions } from "../../sync/fetch";
import { mergeSessions } from "../../sync/merge";
import { getSupabaseConfig, hasLocalSession } from "../../supabase/client";
import { VERSION } from "../../version";
import OverviewPanel from "./OverviewPanel";
import ProjectTable from "./ProjectTable";
import MachinePanel from "./MachinePanel";

interface StatsState {
  stats: OverviewStat;
  mode: "cloud" | "local";
  warning: string | null;
}

export default function StatsView() {
  const [state, setState] = useState<StatsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Login state can't change within the component lifecycle (login/logout
  // happens via CLI), so compute it once instead of doing file I/O per render.
  const [canLogin] = useState(
    () => !!getSupabaseConfig() && !hasLocalSession()
  );
  const { exit } = useApp();

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const local = await collectLocalStats();

      let remote: SessionStat[] = [];
      let mode: "cloud" | "local" = "local";
      let warning: string | null = null;

      // Attempt cloud aggregation only when configured + logged in.
      if (getSupabaseConfig() && hasLocalSession()) {
        try {
          remote = await fetchRemoteSessions();
          mode = "cloud";
        } catch (e) {
          warning = `Cloud sync unavailable: ${
            e instanceof Error ? e.message : String(e)
          }. Showing local data only.`;
        }
      }

      const merged = mergeSessions(local, remote);
      const stats = aggregateSessions(merged);
      setState({
        stats,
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

  useInput(
    useCallback(
      (input: string) => {
        if (input === "q" || input === "\u0003") {
          exit();
        } else if (input === "r") {
          refresh();
        }
      },
      [exit, refresh]
    )
  );

  if (loading) {
    return (
      <Box flexDirection="column" padding={1}>
        <Text color="cyan" bold>
          AgentX Token Stats v{VERSION}
        </Text>
        <Text dimColor>Collecting token usage data...</Text>
      </Box>
    );
  }

  if (error) {
    return (
      <Box flexDirection="column" padding={1}>
        <Text color="red" bold>
          Error: {error}
        </Text>
        <Text dimColor>Press [r] to retry, [q] to quit.</Text>
      </Box>
    );
  }

  if (!state || state.stats.totalSessions === 0) {
    return (
      <Box flexDirection="column" padding={1}>
        <Text color="cyan" bold>
          AgentX Token Stats v{VERSION}
        </Text>
        <Text dimColor italic>
          No token usage data found.
        </Text>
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

  const { stats, mode, warning } = state;
  const machineCount = stats.byMachine.length;
  const modeLabel =
    mode === "cloud"
      ? `cloud \u00b7 ${machineCount} machine${machineCount !== 1 ? "s" : ""}`
      : "local only";

  return (
    <Box flexDirection="column" paddingX={1} paddingY={0}>
      {/* Header */}
      <Box justifyContent="space-between" marginBottom={1}>
        <Text color="cyan" bold>
          {"\u25c8 AgentX Token Stats"}
        </Text>
        <Text dimColor>
          {modeLabel} {" \u00b7 v"}
          {VERSION}
        </Text>
      </Box>

      {warning ? (
        <Box marginBottom={1}>
          <Text color="yellow">{warning}</Text>
        </Box>
      ) : null}

      {/* Per-machine overview */}
      <MachinePanel machines={stats.byMachine} />

      <Box height={1} />

      {/* Tool overview */}
      <OverviewPanel stats={stats} />

      <Box height={1} />

      {/* Project table */}
      <ProjectTable projects={stats.projects} />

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
