/**
 * Renderer preference for the graph view. The URL is the source of truth for
 * navigation, but the engine choice is a device/performance preference, so it
 * lives in localStorage: `3d` (the default when WebGL works) or `2d`.
 */

export type GraphMode = "2d" | "3d";

export const GRAPH_MODE_STORAGE_KEY = "notesmd-graph-mode";

export function isGraphMode(value: unknown): value is GraphMode {
  return value === "2d" || value === "3d";
}

type ReadStorage = Pick<Storage, "getItem">;
type WriteStorage = Pick<Storage, "setItem">;

/** Storage access can throw in private mode or when cookies are blocked. */
function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The stored preference, or null when nothing valid was saved. */
export function readGraphMode(storage: ReadStorage | null = browserStorage()): GraphMode | null {
  try {
    const stored = storage?.getItem(GRAPH_MODE_STORAGE_KEY) ?? null;
    return isGraphMode(stored) ? stored : null;
  } catch {
    return null;
  }
}

/** Persists the choice; a blocked storage keeps the in-memory selection only. */
export function writeGraphMode(
  mode: GraphMode,
  storage: WriteStorage | null = browserStorage(),
): void {
  try {
    storage?.setItem(GRAPH_MODE_STORAGE_KEY, mode);
  } catch {
    // Storage unavailable: the current session still uses the chosen mode.
  }
}

/**
 * A stored `2d` always wins (the user opted out); `3d` is only honoured when
 * the browser actually has WebGL, so a stale preference cannot break the view.
 */
export function resolveGraphMode(stored: GraphMode | null, supported: boolean): GraphMode {
  if (stored === "2d") {
    return "2d";
  }
  return supported ? "3d" : "2d";
}
