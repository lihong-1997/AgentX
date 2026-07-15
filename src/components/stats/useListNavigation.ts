import { useState, useEffect, useCallback } from "react";

interface TermSize {
  rows: number;
  columns: number;
}

function readTermSize(): TermSize {
  return {
    rows: process.stdout.rows ?? 24,
    columns: process.stdout.columns ?? 80,
  };
}

// Module-level shared subscription so every consumer of useTerminalSize
// shares a single "resize" listener instead of each registering its own
// (client-event-listeners).
let termSizeCache: TermSize = readTermSize();
const termSizeListeners = new Set<(size: TermSize) => void>();
let termSizeListenerAttached = false;

function subscribeTermSize(cb: (size: TermSize) => void): () => void {
  if (!termSizeListenerAttached) {
    termSizeListenerAttached = true;
    process.stdout.on("resize", () => {
      termSizeCache = readTermSize();
      for (const fn of termSizeListeners) fn(termSizeCache);
    });
  }
  termSizeListeners.add(cb);
  return () => {
    termSizeListeners.delete(cb);
  };
}

/** Terminal dimensions with live resize support. Defaults to 24x80. */
export function useTerminalSize(): TermSize {
  const [size, setSize] = useState<TermSize>(termSizeCache);

  useEffect(() => {
    // Sync in case the terminal resized between init and mount.
    setSize(termSizeCache);
    return subscribeTermSize(setSize);
  }, []);

  return size;
}

export interface ListNavigation {
  cursor: number;
  scrollTop: number;
  move: (delta: number) => void;
  setCursor: (c: number) => void;
  reset: () => void;
}

/**
 * Cursor + scroll-into-view state for a selectable, scrollable list.
 *
 * `move(delta)` shifts the cursor by `delta` positions.  The scroll offset
 * auto-adjusts (via effect) only when the cursor would leave the visible
 * window, so the view doesn't jump on every keypress.
 *
 * When `itemCount` shrinks (e.g. after a refresh) the cursor is clamped
 * back into range automatically.
 */
export function useListNavigation(
  itemCount: number,
  visibleCount: number
): ListNavigation {
  const [cursor, setCursor] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);

  const maxCursor = Math.max(0, itemCount - 1);

  // Clamp cursor when the list shrinks. Adjust during render (using a
  // stored previous value) instead of in an effect, to avoid an extra
  // render cycle (rerender-derived-state-no-effect).
  const [prevMaxCursor, setPrevMaxCursor] = useState(maxCursor);
  if (maxCursor !== prevMaxCursor) {
    setPrevMaxCursor(maxCursor);
    setCursor((c) => Math.min(c, maxCursor));
  }

  // Scroll-into-view: keep the cursor within the visible window.
  useEffect(() => {
    setScrollTop((st) => {
      if (cursor < st) return cursor;
      if (cursor >= st + visibleCount)
        return Math.max(0, cursor - visibleCount + 1);
      return st;
    });
  }, [cursor, visibleCount]);

  const move = useCallback(
    (delta: number) => {
      setCursor((c) => Math.max(0, Math.min(maxCursor, c + delta)));
    },
    [maxCursor]
  );

  const reset = useCallback(() => {
    setCursor(0);
    setScrollTop(0);
  }, []);

  return { cursor, scrollTop, move, setCursor, reset };
}