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

/**
 * Approximate the display width of a string in a monospace terminal.
 * CJK ideographs, Hangul, kana, and full-width punctuation count as 2
 * columns; everything else counts as 1.  Combining marks are ignored.
 */
export function displayWidth(s: string): number {
  let w = 0;
  for (const ch of s) {
    const code = ch.codePointAt(0) ?? 0;
    if (
      (code >= 0x1100 && code <= 0x115f) || // Hangul Jamo
      (code >= 0x2e80 && code <= 0x303e) || // CJK radicals & punctuation
      (code >= 0x3040 && code <= 0x33bf) || // Hiragana, Katakana, CJK
      (code >= 0x3400 && code <= 0x4dbf) || // CJK Extension A
      (code >= 0x4e00 && code <= 0xa4cf) || // CJK Unified Ideographs
      (code >= 0xac00 && code <= 0xd7af) || // Hangul Syllables
      (code >= 0xf900 && code <= 0xfaff) || // CJK Compatibility Ideographs
      (code >= 0xfe30 && code <= 0xfe6f) || // CJK Compatibility Forms
      (code >= 0xff00 && code <= 0xff60) || // Fullwidth Forms
      (code >= 0xffe0 && code <= 0xffe6) || // Fullwidth Signs
      (code >= 0x20000 && code <= 0x3fffd) // CJK Extension B-F
    ) {
      w += 2;
    } else {
      w += 1;
    }
  }
  return w;
}

/** Truncate *s* so its display width does not exceed *maxW*, appending "..." if cut. */
export function truncateWidth(s: string, maxW: number): string {
  const chars = [...s];
  // Cache each char's display width once so the rollback loop below does
  // not recompute widths for already-measured characters.
  const widths = chars.map(displayWidth);

  let w = 0;
  let i = 0;
  for (; i < chars.length; i++) {
    const cw = widths[i];
    if (w + cw > maxW) break;
    w += cw;
  }
  if (i < chars.length) {
    // Reserve room for the ellipsis.
    while (w > maxW - 1 && i > 0) {
      i--;
      w -= widths[i];
    }
    return i < chars.length ? chars.slice(0, i).join("") + "\u2026" : s;
  }
  return s;
}

/** Pad *s* with spaces to *maxW* display columns. */
export function padWidth(
  s: string,
  maxW: number,
  align: "left" | "right" = "right"
): string {
  const w = displayWidth(s);
  const padLen = Math.max(0, maxW - w);
  const spaces = " ".repeat(padLen);
  return align === "left" ? s + spaces : spaces + s;
}