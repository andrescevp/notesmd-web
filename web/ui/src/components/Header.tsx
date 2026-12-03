import { cn } from "../lib/cn";
import type { Theme } from "../lib/theme";
import type { WriteState } from "../lib/write-state";
import { GraphIcon, MenuIcon, MoonIcon, RefreshIcon, SunIcon } from "./Icons";
import { Badge, IconButton } from "./ui";

export interface HeaderProps {
  vaultName: string | null;
  writeState: WriteState;
  theme: Theme;
  refreshing: boolean;
  graphActive: boolean;
  onToggleGraph: () => void;
  onToggleTheme: () => void;
  onRefresh: () => void;
  onOpenSidebar: () => void;
}

function WriteBadge({ state }: { state: WriteState }) {
  if (state === "enabled") {
    return <Badge tone="success">Writes enabled</Badge>;
  }
  if (state === "disabled") {
    return <Badge>Read-only</Badge>;
  }
  if (state === "unknown") {
    return <Badge tone="danger">API offline</Badge>;
  }
  return <Badge>Checking access</Badge>;
}

export function Header({
  vaultName,
  writeState,
  theme,
  refreshing,
  graphActive,
  onToggleGraph,
  onToggleTheme,
  onRefresh,
  onOpenSidebar,
}: HeaderProps) {
  const isDark = theme === "dark";
  const graphEnabled = vaultName !== null;
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-3 md:px-6">
      <IconButton label="Open vault navigation" className="md:hidden" onClick={onOpenSidebar}>
        <MenuIcon className="size-4" />
      </IconButton>
      <div className="flex min-w-0 items-center gap-2">
        <span className="hidden shrink-0 text-sm font-semibold tracking-tight text-foreground sm:inline">
          notesmd
        </span>
        <span aria-hidden="true" className="hidden text-muted-foreground sm:inline">
          /
        </span>
        <h1 className="truncate text-sm font-medium text-foreground">{vaultName ?? "No vault"}</h1>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <span data-testid="write-badge">
          <WriteBadge state={writeState} />
        </span>
        <IconButton
          label={graphActive ? "Back to note view" : "Open graph view"}
          onClick={onToggleGraph}
          disabled={!graphEnabled}
          aria-pressed={graphActive}
          data-testid="graph-button"
        >
          <GraphIcon className="size-4" />
        </IconButton>
        <IconButton label="Refresh data" onClick={onRefresh} data-testid="refresh-button">
          <RefreshIcon className={cn("size-4", refreshing && "animate-spin")} />
        </IconButton>
        <IconButton
          label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          onClick={onToggleTheme}
          data-testid="theme-toggle"
        >
          {isDark ? <SunIcon className="size-4" /> : <MoonIcon className="size-4" />}
        </IconButton>
      </div>
    </header>
  );
}
