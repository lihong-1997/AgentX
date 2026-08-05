import { Box, Text } from "ink";
import { VERSION } from "../../version";

interface DashboardHeaderProps {
  section: string;
  width: number;
  status?: string;
  statusColor?: "cyan" | "green" | "yellow";
}

/** Compact, shared header for dashboard screens. */
export default function DashboardHeader({
  section,
  width,
  status,
  statusColor = "cyan",
}: DashboardHeaderProps) {
  const showStatus = !!status && width >= 58;

  return (
    <Box width={width} justifyContent="space-between">
      <Text>
        <Text color="magenta" bold>{"◆ AGENTX"}</Text>
        <Text dimColor>{" / "}</Text>
        <Text bold>{section}</Text>
      </Text>
      <Text>
        {showStatus ? (
          <>
            <Text color={statusColor} bold>{`● ${status}`}</Text>
            <Text dimColor>{"  "}</Text>
          </>
        ) : null}
        <Text dimColor>{`v${VERSION}`}</Text>
      </Text>
    </Box>
  );
}
