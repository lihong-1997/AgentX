import { Box, Text } from "ink";
import type { MachineStat } from "../../stats/types";
import {
  barChart,
  formatDate,
  formatTokens,
  padWidth,
  truncateWidth,
} from "../../stats/format";

interface MachinePanelProps {
  machines: MachineStat[];
  width: number;
  maxVisible: number;
}

const BAR_WIDTH = 10;
const TOKEN_WIDTH = 8;
const SESSION_WIDTH = 7;
const PROJECT_WIDTH = 6;
const DATE_WIDTH = 11;

/** Responsive per-machine summary, capped to preserve dashboard height. */
export default function MachinePanel({
  machines,
  width,
  maxVisible,
}: MachinePanelProps) {
  if (machines.length === 0) return null;

  const visible = machines.slice(0, maxVisible);
  const innerWidth = Math.max(20, width - 4);
  const showDetails = innerWidth >= 64;
  const maxTokens = Math.max(
    1,
    ...visible.map((machine) => machine.usage.totalTokens)
  );
  const fullFixedWidth =
    2 + 2 + BAR_WIDTH + 2 + TOKEN_WIDTH + 2 + SESSION_WIDTH + 2 +
    PROJECT_WIDTH + 2 + DATE_WIDTH;
  const compactFixedWidth = 2 + 2 + TOKEN_WIDTH;
  const nameWidth = Math.max(
    8,
    innerWidth - (showDetails ? fullFixedWidth : compactFixedWidth)
  );
  const sourceLabel =
    visible.length < machines.length
      ? `${visible.length} OF ${machines.length} SHOWN`
      : `${machines.length} SOURCE${machines.length === 1 ? "" : "S"}`;

  return (
    <Box
      width={width}
      flexDirection="column"
      borderStyle="round"
      borderColor="gray"
      paddingX={1}
    >
      <Box justifyContent="space-between">
        <Text color="yellow" bold>{"MACHINES"}</Text>
        <Text dimColor>{sourceLabel}</Text>
      </Box>

      {visible.map((machine) => {
        const name = padWidth(
          truncateWidth(machine.machineName, nameWidth),
          nameWidth,
          "left"
        );

        return (
          <Text key={machine.machineId || machine.machineName}>
            <Text color="green" bold>{"● "}</Text>
            <Text bold>{name}</Text>
            {showDetails ? (
              <>
                <Text>{"  "}</Text>
                <Text color="cyan">
                  {barChart(machine.usage.totalTokens, maxTokens, BAR_WIDTH)}
                </Text>
              </>
            ) : null}
            <Text>{"  "}</Text>
            <Text bold>
              {padWidth(formatTokens(machine.usage.totalTokens), TOKEN_WIDTH)}
            </Text>
            {showDetails ? (
              <>
                <Text>{"  "}</Text>
                <Text dimColor>
                  {padWidth(`${machine.sessionCount} sess`, SESSION_WIDTH)}
                </Text>
                <Text>{"  "}</Text>
                <Text dimColor>
                  {padWidth(`${machine.projectCount} proj`, PROJECT_WIDTH)}
                </Text>
                <Text>{"  "}</Text>
                <Text dimColor>
                  {padWidth(formatDate(machine.lastActive), DATE_WIDTH)}
                </Text>
              </>
            ) : null}
          </Text>
        );
      })}
    </Box>
  );
}
