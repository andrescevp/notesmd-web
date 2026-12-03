import { lazy, Suspense, useEffect, useId, useMemo, useState } from "react";
import { useGraph } from "../api/hooks";
import { errorMessage } from "../lib/format";
import { filterGraph, graphFolders, graphTags } from "../lib/graph-filter";
import { isDenseGraph } from "../lib/graph-paint";
import { GraphNodeList } from "./GraphNodeList";
import { Button } from "./ui";

// The force engine is a large browser-only dependency, so the canvas (and the
// library it imports) loads in its own chunk the first time the graph opens.
const GraphCanvas = lazy(() => import("./GraphCanvas"));

/** Sentinel select value meaning "no folder/tag filter". */
const ALL = "*";

export interface GraphViewProps {
  vault: string;
  onOpenNote: (path: string) => void;
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

const DARK_CARD =
  "mx-auto my-16 flex w-full max-w-md flex-col items-center gap-2 rounded-lg border border-white/10 bg-[#0b0f16] p-6 text-center";

export function GraphView({ vault, onOpenNote }: GraphViewProps) {
  const graph = useGraph(vault);
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState<string>(ALL);
  const [tag, setTag] = useState<string>(ALL);
  const [orphansOnly, setOrphansOnly] = useState(false);
  const searchId = useId();
  const folderId = useId();
  const tagId = useId();
  const nodeListId = useId();

  const nodes = useMemo(() => graph.data?.nodes ?? [], [graph.data]);
  const folders = useMemo(() => graphFolders(nodes), [nodes]);
  const tags = useMemo(() => graphTags(nodes), [nodes]);

  // A rename/delete elsewhere can drop the selected folder or tag from the
  // vault; fall back to "all" instead of leaving a blank control and an empty
  // graph behind.
  const folderValue = folder !== ALL && !folders.includes(folder) ? ALL : folder;
  const tagValue = tag !== ALL && !tags.includes(tag) ? ALL : tag;

  useEffect(() => {
    if (!graph.data) {
      return;
    }
    if (folder !== ALL && !folders.includes(folder)) {
      setFolder(ALL);
    }
    if (tag !== ALL && !tags.includes(tag)) {
      setTag(ALL);
    }
  }, [graph.data, folder, folders, tag, tags]);

  const folderFilter = folderValue === ALL ? null : folderValue;
  const tagFilter = tagValue === ALL ? null : tagValue;
  const searching = query.trim() !== "";

  // Folder/tag/orphans prune the graph; the search only highlights, so the
  // neuron field stays readable while non-matching notes dim (spec §3.5).
  const visible = useMemo(() => {
    if (!graph.data) {
      return null;
    }
    return filterGraph(graph.data, { folder: folderFilter, tag: tagFilter, orphansOnly });
  }, [graph.data, folderFilter, tagFilter, orphansOnly]);

  const matched = useMemo(() => {
    if (!graph.data || !searching) {
      return null;
    }
    return filterGraph(graph.data, { query, folder: folderFilter, tag: tagFilter, orphansOnly });
  }, [graph.data, searching, query, folderFilter, tagFilter, orphansOnly]);

  const matchedIds = useMemo(
    () => (matched ? new Set(matched.nodes.map((node) => node.id)) : null),
    [matched],
  );

  const filtersActive = searching || folderValue !== ALL || tagValue !== ALL || orphansOnly;
  const empty = visible !== null && visible.counts.nodes === 0;

  const reset = () => {
    setQuery("");
    setFolder(ALL);
    setTag(ALL);
    setOrphansOnly(false);
  };

  const rootFolders = folders.filter((entry) => entry !== "");

  const countsLabel = graph.isPending
    ? "Building the vault graph…"
    : graph.isError
      ? "Graph unavailable"
      : visible && matched && matched.counts.nodes === 0
        ? `0 matches for “${query.trim()}”`
        : visible
          ? [
              `Showing ${visible.counts.nodes} of ${plural(visible.counts.totalNodes, "note")}`,
              plural(visible.counts.links, "link"),
              visible.counts.orphans > 0 ? plural(visible.counts.orphans, "orphan") : null,
              matched
                ? `${plural(matched.counts.nodes, "match", "matches")} for “${query.trim()}”`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")
          : "Building the vault graph…";

  return (
    <section data-testid="graph-view" className="flex h-full min-h-0 flex-col">
      <div
        data-testid="graph-filters"
        className="shrink-0 space-y-2.5 border-b border-border bg-background px-4 py-3 md:px-8"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1">
            <label
              htmlFor={searchId}
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Search graph
            </label>
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Title, path or #tag"
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <div>
            <label
              htmlFor={folderId}
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Folder
            </label>
            <select
              id={folderId}
              value={folderValue}
              onChange={(event) => setFolder(event.target.value)}
              className="h-9 min-w-36 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
            >
              <option value={ALL}>All folders</option>
              {folders.includes("") ? <option value="">/ (root)</option> : null}
              {rootFolders.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={tagId} className="mb-1 block text-xs font-medium text-muted-foreground">
              Tag
            </label>
            <select
              id={tagId}
              value={tagValue}
              onChange={(event) => setTag(event.target.value)}
              className="h-9 min-w-32 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
            >
              <option value={ALL}>All tags</option>
              {tags.map((entry) => (
                <option key={entry} value={entry}>
                  #{entry}
                </option>
              ))}
            </select>
          </div>
          <label className="flex h-9 items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={orphansOnly}
              onChange={(event) => setOrphansOnly(event.target.checked)}
              className="size-4 rounded border-input accent-primary"
            />
            Orphans only
          </label>
          <Button size="sm" variant="secondary" onClick={reset} disabled={!filtersActive}>
            Reset
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <p aria-live="polite" data-testid="graph-counts">
            {countsLabel}
          </p>
          <p>Drag to pan · scroll to zoom · click a node to open its note.</p>
          <p className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2 rounded-full bg-cyan-400" /> wiki link
            <span aria-hidden="true" className="ml-2 size-2 rounded-full bg-violet-400" /> markdown
            link
          </p>
        </div>

        {graph.data?.truncated ? (
          <p role="status" data-testid="graph-truncated" className="text-xs text-warning">
            The scan hit the server cap, so this graph is incomplete.
          </p>
        ) : null}

        <GraphNodeList id={nodeListId} nodes={visible?.nodes ?? []} onOpenNode={onOpenNote} />
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#05070a]">
        {graph.isPending ? (
          <div className={DARK_CARD} data-testid="graph-loading">
            <p className="text-sm font-medium text-slate-100">Building the vault graph…</p>
            <p className="text-xs leading-5 text-slate-400">
              Reading every note and resolving its links.
            </p>
          </div>
        ) : graph.isError ? (
          <div role="alert" className={DARK_CARD} data-testid="graph-error">
            <p className="text-sm font-medium text-slate-100">Could not build the graph</p>
            <p className="text-xs leading-5 text-slate-400">{errorMessage(graph.error)}</p>
            <Button
              size="sm"
              variant="secondary"
              className="mt-1"
              onClick={() => void graph.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : empty ? (
          <div className={DARK_CARD} data-testid="graph-empty">
            <p className="text-sm font-medium text-slate-100">
              {graph.data && graph.data.nodes.length === 0
                ? "This vault has no markdown notes yet"
                : "No notes match these filters"}
            </p>
            <p className="text-xs leading-5 text-slate-400">
              {graph.data && graph.data.nodes.length === 0
                ? "Create a note and its links will appear here."
                : "Relax the search, folder, tag or orphan filters to see more of the graph."}
            </p>
            {filtersActive ? (
              <Button size="sm" variant="secondary" className="mt-1" onClick={reset}>
                Reset filters
              </Button>
            ) : null}
          </div>
        ) : visible ? (
          <Suspense
            fallback={
              <div className={DARK_CARD} data-testid="graph-engine-loading">
                <p className="text-sm font-medium text-slate-100">Loading the graph engine…</p>
              </div>
            }
          >
            <GraphCanvas
              nodes={visible.nodes}
              links={visible.links}
              matchedIds={matchedIds}
              dense={isDenseGraph(visible.counts.nodes, visible.counts.links)}
              describedBy={nodeListId}
              onOpenNode={onOpenNote}
            />
          </Suspense>
        ) : null}
      </div>
    </section>
  );
}

export default GraphView;
