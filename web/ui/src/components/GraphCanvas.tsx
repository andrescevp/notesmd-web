import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D, {
  type ForceGraphMethods,
  type LinkObject,
  type NodeObject,
} from "react-force-graph-2d";
import type { GraphLink, GraphNode } from "../api/types";
import { nodeDegree } from "../lib/graph-filter";
import {
  copyGraphData,
  linkColor,
  nodeColor,
  nodeRadius,
  paintNeuron,
  paintPointerArea,
  particleColor,
  particleCount,
} from "../lib/graph-paint";

export interface GraphCanvasProps {
  nodes: GraphNode[];
  links: GraphLink[];
  matchedIds: ReadonlySet<string> | null;
  /** Large graphs drop the glow and particles; the view decides the budget. */
  dense: boolean;
  /** Id of the accessible node list that describes this canvas. */
  describedBy?: string;
  onOpenNode: (path: string) => void;
}

type ForceNode = NodeObject<GraphNode>;
type ForceLink = LinkObject<GraphNode, GraphLink>;

const CANVAS_BACKGROUND = "#05070a";
const LABEL_ZOOM = 1.35;
const FINGER_SLOP = 3;
const RESIZE_REFIT_DELAY_MS = 180;
const RESIZE_REFIT_DELTA = 48;

interface Size {
  width: number;
  height: number;
}

/** The library redraws continuously while particles move; honour the OS. */
function usePrefersReducedMotion(): boolean {
  const matches = () =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [reduced, setReduced] = useState(matches);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  return reduced;
}

export function GraphCanvas({
  nodes,
  links,
  matchedIds,
  dense,
  describedBy,
  onOpenNode,
}: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const graphRef = useRef<ForceGraphMethods<GraphNode, GraphLink> | undefined>(undefined);
  // The data set that was already fitted; a filter change yields a new array,
  // while engine stops caused by dragging keep the same one.
  const fittedRef = useRef<GraphNode[] | null>(null);
  const fitRef = useRef<(force?: boolean) => void>(() => {});
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  const cameraMs = reducedMotion ? 0 : 300;

  const fitGraph = useCallback(
    (force = false) => {
      const graph = graphRef.current;
      if (!graph || (!force && fittedRef.current === nodes)) {
        return;
      }
      fittedRef.current = nodes;
      // A one- or two-node bounding box is nearly a point: zoomToFit would blow
      // the zoom up and push the node off-screen. Center at a readable scale.
      if (nodes.length <= 2) {
        graph.centerAt(0, 0, cameraMs);
        graph.zoom(1.6, cameraMs);
        return;
      }
      graph.zoomToFit(reducedMotion ? 0 : 500, 70);
    },
    [cameraMs, nodes, reducedMotion],
  );

  useEffect(() => {
    fitRef.current = fitGraph;
  }, [fitGraph]);

  // Track the pane size and refit after a real resize (sidebar, window, mobile
  // rotation) without fighting the user on every layout tick.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }
    let timer: number | undefined;
    let previous: Size = { width: 0, height: 0 };
    const update = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (width === previous.width && height === previous.height) {
        return;
      }
      const changedALot =
        previous.width > 0 &&
        previous.height > 0 &&
        (Math.abs(width - previous.width) > RESIZE_REFIT_DELTA ||
          Math.abs(height - previous.height) > RESIZE_REFIT_DELTA);
      previous = { width, height };
      setSize({ width, height });
      if (changedALot) {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => fitRef.current(true), RESIZE_REFIT_DELAY_MS);
      }
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      return () => window.clearTimeout(timer);
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  // The force engine mutates whatever it receives, so it always gets a copy;
  // the query cache must keep the server response untouched.
  const data = useMemo(() => copyGraphData(nodes, links), [nodes, links]);
  const degree = useMemo(() => nodeDegree(links), [links]);

  const paintNode = useCallback(
    (node: ForceNode, context: CanvasRenderingContext2D, scale: number) => {
      const id = String(node.id);
      const active = hovered === id || selected === id;
      paintNeuron(context, {
        x: node.x ?? 0,
        y: node.y ?? 0,
        radius: nodeRadius(degree.get(id) ?? 0),
        color: nodeColor(node),
        scale,
        dense,
        dimmed: matchedIds !== null && !matchedIds.has(id),
        active,
        highlighted: matchedIds?.has(id) ?? false,
        label: node.title || node.name,
        showLabel: active || scale >= LABEL_ZOOM,
      });
    },
    [degree, dense, hovered, matchedIds, selected],
  );

  const paintPointer = useCallback(
    (node: ForceNode, paintColor: string, context: CanvasRenderingContext2D, scale: number) => {
      paintPointerArea(context, {
        x: node.x ?? 0,
        y: node.y ?? 0,
        radius: nodeRadius(degree.get(String(node.id)) ?? 0) + FINGER_SLOP / scale,
        paintColor,
      });
    },
    [degree],
  );

  const linkColors = useCallback((link: ForceLink) => linkColor(link, matchedIds), [matchedIds]);

  const particles = useCallback(
    (link: ForceLink) => (reducedMotion ? 0 : particleCount(link, { dense, matchedIds })),
    [dense, matchedIds, reducedMotion],
  );

  const openNode = useCallback(
    (node: ForceNode) => {
      const id = String(node.id);
      setSelected(id);
      onOpenNode(node.path || id);
    },
    [onOpenNode],
  );

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      data-testid="graph-canvas"
      role="img"
      aria-label={`Neuron graph with ${nodes.length} notes and ${links.length} links`}
      aria-describedby={describedBy}
    >
      {size.width > 0 && size.height > 0 ? (
        <ForceGraph2D<GraphNode, GraphLink>
          ref={graphRef}
          graphData={data}
          width={size.width}
          height={size.height}
          backgroundColor={CANVAS_BACKGROUND}
          nodeId="id"
          nodeCanvasObject={paintNode}
          nodeCanvasObjectMode={() => "replace"}
          nodePointerAreaPaint={paintPointer}
          linkColor={linkColors}
          linkWidth={1}
          linkDirectionalParticles={particles}
          linkDirectionalParticleSpeed={0.004}
          linkDirectionalParticleWidth={1.2}
          linkDirectionalParticleColor={particleColor}
          cooldownTicks={150}
          maxZoom={4}
          onEngineStop={() => fitGraph()}
          onNodeHover={(node) => setHovered(node ? String(node.id) : null)}
          onNodeClick={openNode}
          nodeLabel={() => ""}
        />
      ) : null}
    </div>
  );
}

export default GraphCanvas;
