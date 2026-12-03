import { lazy, Suspense } from "react";
import { basename } from "../lib/paths";
import type { ParsedRoute } from "../lib/routes";
import { EmptyMain, type EmptyMainStatus } from "./EmptyMain";
import { FileView } from "./FileView";
import { NoteView } from "./NoteView";
import { SearchResults } from "./SearchResults";
import { LoadingState } from "./StateMessage";

// The graph view owns the force engine chunk, so it never ships with the note.
const GraphView = lazy(() => import("./GraphView"));

export interface MainPaneProps {
  vault: string | null;
  route: ParsedRoute;
  writeEnabled: boolean;
  emptyStatus: EmptyMainStatus;
  vaultsError: unknown;
  onOpenNote: (path: string) => void;
  onOpenFile: (path: string) => void;
  onPageChange: (page: number) => void;
  onRetryVaults: () => void;
  onSaved: (path: string) => void;
}

/**
 * The main pane is a pure function of the route: the URL decides whether the
 * graph, search results, a file preview, a note or the empty state is shown.
 * A file opened from a direct link has no tree metadata yet; FileView HEADs the
 * raw endpoint and fills size/modified itself.
 */
export function MainPane({
  vault,
  route,
  writeEnabled,
  emptyStatus,
  vaultsError,
  onOpenNote,
  onOpenFile,
  onPageChange,
  onRetryVaults,
  onSaved,
}: MainPaneProps) {
  if (route.kind === "graph" && vault) {
    return (
      <Suspense
        fallback={
          <div className="p-6">
            <LoadingState label="Loading graph view" />
          </div>
        }
      >
        <GraphView vault={vault} onOpenNote={onOpenNote} />
      </Suspense>
    );
  }

  if (route.kind === "search" && vault) {
    return (
      <SearchResults
        vault={vault}
        call={{ query: route.query, page: route.page }}
        onPageChange={onPageChange}
        onOpenNote={onOpenNote}
      />
    );
  }

  if (route.kind === "file" && vault) {
    return (
      <FileView
        vault={vault}
        entry={{ name: basename(route.path), path: route.path, type: "file" }}
      />
    );
  }

  if (route.kind === "note" && vault) {
    return (
      <NoteView
        key={route.path}
        vault={vault}
        path={route.path}
        writeEnabled={writeEnabled}
        onOpenNote={onOpenNote}
        onOpenFile={onOpenFile}
        onSaved={onSaved}
      />
    );
  }

  return <EmptyMain status={emptyStatus} error={vaultsError} onRetry={onRetryVaults} />;
}
