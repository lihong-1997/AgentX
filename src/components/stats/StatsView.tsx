import { useState, useEffect, useCallback } from "react";
import { Box, Text, useApp, useInput } from "ink";
import type { OverviewStat } from "../../stats/types";
import { collectAllStats } from "../../stats/aggregator";
import { VERSION } from "../../version";
import OverviewPanel from "./OverviewPanel";
import ProjectTable from "./ProjectTable";

export default function StatsView() {
  const [stats, setStats] = useState<OverviewStat | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { exit } = useApp();

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    collectAllStats()
      .then((s) => {
        setStats(s);
        setLoading(false);
      })
      .catch((e) => {
        setError(e?.message || String(e));
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useInput((input) => {
    if (input === "q" || input === "\u0003") {
      // 'q' or Ctrl+C
      exit();
    } else if (input === "r") {
      refresh();
    }
  });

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

  if (!stats || (stats.totalSessions === 0)) {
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
        <Box marginTop={1}>
          <Text dimColor>Press [q] to quit.</Text>
        </Box>
      </Box>
    );
  }

  return (
    <Box flexDirection="column" paddingX={1} paddingY={0}>
      {/* Header */}
      <Box justifyContent="space-between" marginBottom={1}>
        <Text color="cyan" bold>
          {"\u25c8 AgentX Token Stats"}
        </Text>
        <Text dimColor>v{VERSION}</Text>
      </Box>

      {/* Overview */}
      <OverviewPanel stats={stats} />

      {/* Spacer */}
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
