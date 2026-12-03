import { lazy, Suspense, useEffect, useId, useMemo, useState } from "react";
import { useGraph } from "../api/hooks";
import { errorMessage } from "../lib/format";
import { type FilteredGraph, filterGraph, graphFolders, graphTags } from "../lib/graph-filter";
import { isDenseGraph } from "../lib/graph-paint";
import { useGraphMode } from "../lib/use-graph-mode";
import { GraphErrorBoundary } from "./GraphErrorBoundary";
import { ALL, GraphFilterBar } from "./GraphFilterBar";
import { GraphModeToggle } from "./GraphModeToggle";
import { GraphNodeList } from "./GraphNodeList";
import { Button } from "./ui";

// The force engine is a large browser-only dependency, so the canvas (and the
// library it imports) loads in its own chunk the first time the graph opens.
const GraphCanvas = lazy(() => import("./GraphCanvas"));
const loadGraphCanvas3D = () => import("./GraphCanvas3D");

export interface GraphViewProps {
  vault: string;
  onOpenNote: (path: string) => void;
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

const DARK_CARD =
  "mx-auto my-16 flex w-full max-w-md flex-col items-center gap-2 rounded-lg border border-white/10 bg-[#0b0f16] p-6 text-center";

const FALLBACK_NOTICE =
  "absolute inset-x-4 top-4 z-10 mx-auto flex max-w-md items-center gap-3 rounded-lg border border-white/10 bg-[#0b0f16]/95 p-3 text-xs text-slate-200";

export function GraphView({ vault, onOpenNote }: GraphViewProps) {
  const graph = useGraph(vault);
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState<string>(ALL);
  const [tag, setTag] = useState<string>(ALL);
  const [orphansOnly, setOrphansOnly] = useState(false);
  const nodeListId = useId();
  // Device preference: stored 2D wins, otherwise 3D when WebGL is available.
  const { mode, supported, setMode } = useGraphMode();
  const threeD = mode === "3d";
  // React.lazy caches a rejected import for the page lifetime, so a retry gets
  // a fresh lazy component and can re-fetch a chunk that failed mid-deploy.
  const [canvas3dAttempt, setCanvas3dAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the attempt is the cache key that re-creates the lazy component
  const GraphCanvas3D = useMemo(() => lazy(loadGraphCanvas3D), [canvas3dAttempt]);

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

  // Both canvases share one contract, so the view only picks the engine.
  const canvasProps = (graph: FilteredGraph) => ({
    nodes: graph.nodes,
    links: graph.links,
    matchedIds,
    dense: isDenseGraph(graph.counts.nodes, graph.counts.links),
    describedBy: nodeListId,
    onOpenNode: onOpenNote,
  });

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
        <GraphFilterBar
          query={query}
          onQueryChange={setQuery}
          folder={folderValue}
          folders={folders}
          onFolderChange={setFolder}
          tag={tagValue}
          tags={tags}
          onTagChange={setTag}
          orphansOnly={orphansOnly}
          onOrphansOnlyChange={setOrphansOnly}
          filtersActive={filtersActive}
          onReset={reset}
        />

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <p aria-live="polite" data-testid="graph-counts">
            {countsLabel}
          </p>
          <p>{`Drag to ${threeD ? "orbit" : "pan"} · scroll to zoom · click a node to open its note.`}</p>
          <GraphModeToggle mode={mode} supported={supported} onChange={setMode} />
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
            {threeD ? (
              <GraphErrorBoundary
                fallback={(retry) => (
                  <>
                    <GraphCanvas {...canvasProps(visible)} />
                    <div role="alert" data-testid="graph-3d-fallback" className={FALLBACK_NOTICE}>
                      <p className="flex-1">
                        The 3D renderer failed. Showing the 2D graph instead.
                      </p>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setCanvas3dAttempt((attempt) => attempt + 1);
                          retry();
                        }}
                      >
                        Retry 3D
                      </Button>
                    </div>
                  </>
                )}
              >
                <GraphCanvas3D {...canvasProps(visible)} />
              </GraphErrorBoundary>
            ) : (
              <GraphCanvas {...canvasProps(visible)} />
            )}
          </Suspense>
        ) : null}
      </div>
    </section>
  );
}

export default GraphView;
