import type { GraphMode } from "../lib/graph-mode";

export interface GraphModeToggleProps {
  mode: GraphMode;
  /** Whether the browser can run the 3D engine; without it there is no choice. */
  supported: boolean;
  onChange: (mode: GraphMode) => void;
}

/** Badge naming the active engine plus the persisted 2D/3D switch. */
export function GraphModeToggle({ mode, supported, onChange }: GraphModeToggleProps) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        data-testid="graph-mode"
        className="rounded-full border border-cyan-400/30 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-cyan-300 uppercase"
      >
        {mode === "3d" ? "3D radiography" : "2D fallback"}
      </span>
      {supported ? (
        <button
          type="button"
          data-testid="graph-mode-toggle"
          onClick={() => onChange(mode === "3d" ? "2d" : "3d")}
          className="rounded-full border border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          {mode === "3d" ? "Use 2D" : "Use 3D"}
        </button>
      ) : null}
    </span>
  );
}

export default GraphModeToggle;
