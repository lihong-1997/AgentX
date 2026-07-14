import { Box, Text } from "ink";
import type { MachineStat } from "../../stats/types";
import { formatTokens, formatNumber, formatDate } from "../../stats/format";

interface MachinePanelProps {
  machines: MachineStat[];
}

/** Per-machine overview: one row per registered device with totals. */
export default function MachinePanel({ machines }: MachinePanelProps) {
  if (machines.length === 0) return null;

  const maxTokens = Math.max(...machines.map((m) => m.usage.totalTokens), 1);

  return (
    <Box flexDirection="column" borderStyle="round" borderColor="gray" paddingX={1}>
      <Box marginBottom={1}>
        <Text bold color="yellow">
          {" By Machine "}
        </Text>
      </Box>

      {machines.map((m, i) => {
        const barLen = Math.round((m.usage.totalTokens / maxTokens) * 20);
        const bar = "\u2588".repeat(Math.max(0, barLen));
        const name =
          m.machineName.length > 18
            ? m.machineName.slice(0, 16) + ".."
            : m.machineName;

        return (
          <Box key={m.machineId || i} flexDirection="column">
            <Text>
              <Text bold color="green">
                {name.padEnd(18)}
              </Text>
              <Text color="green">{bar}</Text>
              <Text> </Text>
              <Text bold>{formatTokens(m.usage.totalTokens).padStart(8)}</Text>
            </Text>
            <Text dimColor>
              {`  ${formatNumber(m.usage.totalTokens)} tokens  |  ${m.sessionCount} sess  |  ${m.projectCount} proj  |  ${formatDate(m.lastActive)}`}
            </Text>
          </Box>
        );
      })}
    </Box>
  );
}
