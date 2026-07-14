import { Text } from "ink";
import { barChart, formatTokens, formatNumber } from "../../stats/format";

interface BarProps {
  label: string;
  value: number;
  max: number;
  width?: number;
  color?: string;
}

/** A horizontal bar chart row: label + bar + value. */
export default function Bar({
  label,
  value,
  max,
  width = 24,
  color = "green",
}: BarProps) {
  const bar = barChart(value, max, width);
  const display = value > 0 ? formatTokens(value) : "-";

  return (
    <Text>
      <Text bold color={color}>
        {label.padEnd(8)}
      </Text>
      <Text color={color}>{bar}</Text>
      <Text> </Text>
      <Text bold>{display.padStart(8)}</Text>
      <Text dimColor> ({formatNumber(value)})</Text>
    </Text>
  );
}
