import { useCallback, useState } from "react";
import { type GraphMode, readGraphMode, resolveGraphMode, writeGraphMode } from "./graph-mode";
import { supportsWebGL } from "./webgl";

export interface GraphModeState {
  /** Effective engine: a stored 2D choice or missing WebGL yields "2d". */
  mode: GraphMode;
  /** Whether this client can run the 3D engine at all. */
  supported: boolean;
  setMode: (mode: GraphMode) => void;
}

/**
 * Device-level renderer preference for the graph. The probe and the stored
 * value are read once per mount (the probe releases its context), and every
 * explicit choice is persisted so it survives route changes and reloads.
 */
export function useGraphMode(): GraphModeState {
  const [supported] = useState(() => supportsWebGL());
  const [stored, setStored] = useState<GraphMode | null>(() => readGraphMode());
  const mode = resolveGraphMode(stored, supported);

  const setMode = useCallback((next: GraphMode) => {
    setStored(next);
    writeGraphMode(next);
  }, []);

  return { mode, supported, setMode };
}
