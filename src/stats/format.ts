/** Format a token count with K/M suffixes, e.g. 4306920 -> "4.3M" */
export function formatTokens(n: number): string {
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1) + "B";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return String(n);
}

/** Format a number with thousands separators, e.g. 4306920 -> "4,306,920" */
export function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}

/** Render an ASCII bar chart proportional to value/max. */
export function barChart(value: number, max: number, width: number): string {
  if (max <= 0 || value <= 0) return "";
  const filled = Math.max(1, Math.round((value / max) * width));
  return "\u2588".repeat(filled) + "\u2591".repeat(width - filled);
}

/** Format a timestamp (ms) as a short date string. */
export function formatDate(ms: number): string {
  if (!ms) return "-";
  const d = new Date(ms);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${month}-${day} ${hh}:${mm}`;
}

/** Extract the last path segment as project name. */
export function projectName(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || path;
}
