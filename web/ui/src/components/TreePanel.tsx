import { useTree } from "../api/hooks";
import { cn } from "../lib/cn";
import { Breadcrumb } from "./Breadcrumb";
import { ChevronRightIcon, FileIcon, FolderIcon } from "./Icons";
import { LoadingState, StateMessage } from "./StateMessage";

export interface TreePanelProps {
  vault: string | null;
  path: string;
  activeNote: string | null;
  onNavigate: (path: string) => void;
  onOpenNote: (path: string) => void;
}

export function TreePanel({ vault, path, activeNote, onNavigate, onOpenNote }: TreePanelProps) {
  const tree = useTree(vault, path);

  if (!vault) {
    return <p className="p-4 text-sm text-muted-foreground">Select a vault to browse its notes.</p>;
  }

  const segments = path.split("/").filter(Boolean);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-border px-3 py-2">
        <Breadcrumb segments={segments} onNavigate={onNavigate} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2" data-testid="tree">
        {tree.isPending ? (
          <div className="px-1 py-2">
            <LoadingState label="Loading folder" />
          </div>
        ) : tree.isError ? (
          <StateMessage
            compact
            title="Could not load this folder"
            error={tree.error}
            onRetry={() => void tree.refetch()}
          />
        ) : tree.data.entries.length === 0 ? (
          <div className="px-2 py-8 text-center">
            <p className="text-sm font-medium text-foreground">This folder is empty</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Open another folder or create a note.
            </p>
          </div>
        ) : (
          <ul className="space-y-0.5">
            {tree.data.entries.map((entry) => {
              const isDir = entry.type === "dir";
              const isActive = !isDir && entry.path === activeNote;
              return (
                <li key={entry.path}>
                  <button
                    type="button"
                    data-testid="tree-entry"
                    data-path={entry.path}
                    data-entry-type={entry.type}
                    onClick={() => (isDir ? onNavigate(entry.path) : onOpenNote(entry.path))}
                    title={entry.path}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-foreground transition-colors hover:bg-muted",
                      isActive && "bg-muted font-medium",
                    )}
                  >
                    {isDir ? (
                      <FolderIcon className="size-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <FileIcon className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="truncate">{entry.name}</span>
                    {isDir ? (
                      <ChevronRightIcon className="ml-auto size-3.5 shrink-0 text-muted-foreground" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {tree.data?.truncated ? (
          <p className="px-2 py-3 text-[11px] leading-4 text-muted-foreground">
            Showing the first 500 entries in this folder.
          </p>
        ) : null}
      </div>
    </div>
  );
}
