import type { GraphNode } from "../api/types";
import { NODE_LIST_LIMIT } from "../lib/graph-paint";

export interface GraphNodeListProps {
  id: string;
  nodes: GraphNode[];
  onOpenNode: (path: string) => void;
}

/**
 * Keyboard and assistive-technology path into the graph: the canvas is
 * pointer-only, so every visible note also exists as a real button here. The
 * list is capped so a 2000-node vault never floods the DOM.
 */
export function GraphNodeList({ id, nodes, onOpenNode }: GraphNodeListProps) {
  if (nodes.length === 0) {
    return null;
  }
  const shown = nodes.slice(0, NODE_LIST_LIMIT);
  return (
    <details id={id} data-testid="graph-node-list" className="text-xs text-muted-foreground">
      <summary className="w-fit cursor-pointer select-none rounded-sm px-1 py-0.5 font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        Notes in this view ({nodes.length})
      </summary>
      <ul className="mt-1.5 max-h-40 space-y-0.5 overflow-y-auto pr-1">
        {shown.map((node) => (
          <li key={node.id}>
            <button
              type="button"
              onClick={() => onOpenNode(node.path)}
              className="flex w-full items-baseline gap-2 rounded-sm px-1.5 py-1 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            >
              <span className="truncate font-medium text-foreground">
                {node.title || node.name}
              </span>
              <span className="truncate font-mono text-[11px] text-muted-foreground">
                {node.path}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {nodes.length > shown.length ? (
        <p className="mt-1">
          First {shown.length} of {nodes.length} notes; open the vault tree to browse the rest.
        </p>
      ) : null}
    </details>
  );
}
