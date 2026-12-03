import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ForceGraph3D, {
  type ForceGraphMethods,
  type LinkObject,
  type NodeObject,
} from "react-force-graph-3d";
import type { Group } from "three";
import type { GraphLink, GraphNode } from "../api/types";
import { BRAIN_RADIUS, createBrainScene, disposeBrainScene } from "../lib/brain-scene";
import { nodeDegree } from "../lib/graph-filter";
import { usePrefersReducedMotion } from "../lib/graph-hooks";
import {
  copyGraphData,
  linkColor,
  nodeColor,
  nodeRadius,
  particleColor,
  particleCount,
} from "../lib/graph-paint";
import { createNeuronSprite } from "../lib/neuron-sprite";

export interface GraphCanvas3DProps {
  nodes: GraphNode[];
  links: GraphLink[];
  matchedIds: ReadonlySet<string> | null;
  /** Large graphs drop the sprites and particles; the view decides the budget. */
  dense: boolean;
  /** Id of the accessible node list that describes this canvas. */
  describedBy?: string;
  onOpenNode: (path: string) => void;
}

type ForceNode = NodeObject<GraphNode>;
type ForceLink = LinkObject<GraphNode, GraphLink>;

const CANVAS_BACKGROUND = "#02040a";
const RESIZE_REFIT_DELAY_MS = 180;
const RESIZE_REFIT_DELTA = 48;
const SINGLE_NODE_CAMERA_Z = 260;
const SPIN_STEP = 0.0007;

interface Size {
  width: number;
  height: number;
}

export function GraphCanvas3D({
  nodes,
  links,
  matchedIds,
  dense,
  describedBy,
  onOpenNode,
}: GraphCanvas3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const graphRef = useRef<ForceGraphMethods<GraphNode, GraphLink> | undefined>(undefined);
  const shellRef = useRef<Group | null>(null);
  // The data set that was already fitted; a filter change yields a new array,
  // while engine stops caused by dragging keep the same one.
  const fittedRef = useRef<GraphNode[] | null>(null);
  const fitRef = useRef<(force?: boolean) => void>(() => {});
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [shellReady, setShellReady] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  const cameraMs = reducedMotion ? 0 : 300;

  // The force engine mutates whatever it receives, so it always gets a copy;
  // the query cache must keep the server response untouched.
  const data = useMemo(() => copyGraphData(nodes, links), [nodes, links]);
  const degree = useMemo(() => nodeDegree(links), [links]);

  const fitGraph = useCallback(
    (force = false) => {
      const graph = graphRef.current;
      if (!graph || (!force && fittedRef.current === nodes)) {
        return;
      }
      fittedRef.current = nodes;

      // Grow the shell around the settled cloud so neurons stay inside the
      // brain; a filtered subset never shrinks it below the base size.
      const shell = shellRef.current;
      if (shell) {
        let spread = 0;
        for (const node of data.nodes as Array<
          GraphNode & { x?: number; y?: number; z?: number }
        >) {
          spread = Math.max(spread, Math.hypot(node.x ?? 0, node.y ?? 0, node.z ?? 0));
        }
        if (spread > 0) {
          shell.scale.setScalar(Math.max(1, (spread * 1.12) / BRAIN_RADIUS));
        }
      }

      // A one- or two-node bounding box is nearly a point: zoomToFit would put
      // the camera inside the shell, so frame it at a readable distance.
      if (nodes.length <= 2) {
        graph.cameraPosition(
          { x: 0, y: 0, z: SINGLE_NODE_CAMERA_Z },
          { x: 0, y: 0, z: 0 },
          cameraMs,
        );
        return;
      }
      graph.zoomToFit(reducedMotion ? 0 : 600, 70);
    },
    [cameraMs, data, nodes, reducedMotion],
  );

  useEffect(() => {
    fitRef.current = fitGraph;
  }, [fitGraph]);

  // The brain shell lives in the engine's scene. The engine only mounts once
  // the container has a size, so the shell waits for that first measure.
  useEffect(() => {
    const graph = graphRef.current;
    if (!graph || shellRef.current || size.width === 0 || size.height === 0) {
      return;
    }
    const shell = createBrainScene();
    graph.scene().add(shell);
    shellRef.current = shell;
    setShellReady(true);
  }, [size]);

  useEffect(
    () => () => {
      const shell = shellRef.current;
      if (!shell) {
        return;
      }
      shell.parent?.remove(shell);
      disposeBrainScene(shell);
      shellRef.current = null;
    },
    [],
  );

  // A very slow yaw keeps the x-ray shell alive without distracting; it is
  // opt-in by motion preference and stops when the tab is closed.
  useEffect(() => {
    const shell = shellRef.current;
    if (reducedMotion || !shellReady || !shell || typeof requestAnimationFrame !== "function") {
      return;
    }
    let frame = requestAnimationFrame(function spin() {
      shell.rotation.y += SPIN_STEP;
      frame = requestAnimationFrame(spin);
    });
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion, shellReady]);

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

  const neuronObject = useCallback(
    (node: ForceNode) => {
      const id = String(node.id);
      return createNeuronSprite(node, degree.get(id) ?? 0, {
        dimmed: matchedIds !== null && !matchedIds.has(id),
        highlighted: matchedIds?.has(id) ?? false,
      });
    },
    [degree, matchedIds],
  );

  const nodeSize = useCallback(
    (node: ForceNode) => nodeRadius(degree.get(String(node.id)) ?? 0) ** 3,
    [degree],
  );

  const linkColors = useCallback((link: ForceLink) => linkColor(link, matchedIds), [matchedIds]);

  const particles = useCallback(
    (link: ForceLink) => (reducedMotion ? 0 : particleCount(link, { dense, matchedIds })),
    [dense, matchedIds, reducedMotion],
  );

  const openNode = useCallback(
    (node: ForceNode) => {
      onOpenNode(node.path || String(node.id));
    },
    [onOpenNode],
  );

  return (
    <div
      ref={containerRef}
      className="graph-radiography absolute inset-0"
      data-testid="graph-canvas"
      role="img"
      aria-label={`3D neuron graph with ${nodes.length} notes and ${links.length} links`}
      aria-describedby={describedBy}
    >
      {size.width > 0 && size.height > 0 ? (
        <ForceGraph3D<GraphNode, GraphLink>
          ref={graphRef}
          graphData={data}
          width={size.width}
          height={size.height}
          backgroundColor={CANVAS_BACKGROUND}
          showNavInfo={false}
          enableNavigationControls
          nodeId="id"
          nodeLabel={() => ""}
          nodeColor={nodeColor}
          nodeVal={nodeSize}
          nodeThreeObject={dense ? undefined : neuronObject}
          nodeThreeObjectExtend={false}
          linkColor={linkColors}
          linkOpacity={0.8}
          linkWidth={1}
          linkDirectionalParticles={particles}
          linkDirectionalParticleSpeed={0.004}
          linkDirectionalParticleWidth={1.2}
          linkDirectionalParticleColor={particleColor}
          cooldownTicks={150}
          onEngineStop={() => fitGraph()}
          onNodeClick={openNode}
        />
      ) : null}
    </div>
  );
}

export default GraphCanvas3D;
