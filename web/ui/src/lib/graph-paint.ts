import type { GraphNode } from "../api/types";

/** Above either limit the canvas switches to the flat, particle-free paint. */
export const DENSE_NODE_LIMIT = 600;
export const DENSE_LINK_LIMIT = 800;
/** The accessible node list caps its buttons to keep the DOM small. */
export const NODE_LIST_LIMIT = 200;

const TAU = Math.PI * 2;

/** Neuron soma palette; folders hash onto it so colors stay stable per vault. */
const PALETTE = ["#22d3ee", "#a78bfa", "#2dd4bf", "#f472b6", "#fbbf24", "#a3e635", "#60a5fa"];

const WIKI_LINK = "rgba(34, 211, 238, 0.24)";
const MARKDOWN_LINK = "rgba(167, 139, 250, 0.22)";
const FAINT_LINK = "rgba(148, 163, 184, 0.07)";

export interface LinkLike {
  source?: unknown;
  target?: unknown;
  type?: string;
}

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

export function withAlpha(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = (value >> 16) & 0xff;
  const green = (value >> 8) & 0xff;
  const blue = value & 0xff;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

/** Color by folder, falling back to the first tag so root notes stay distinct. */
export function nodeColor(node: Pick<GraphNode, "folder" | "tags">): string {
  const key = node.folder || node.tags[0] || "root";
  return PALETTE[hashString(key) % PALETTE.length];
}

/** Soma radius grows with degree so hubs read as bigger neurons. */
export function nodeRadius(degree: number): number {
  return 3 + Math.min(6, Math.sqrt(degree) * 1.7);
}

export function isDenseGraph(nodeCount: number, linkCount: number): boolean {
  return nodeCount > DENSE_NODE_LIMIT || linkCount > DENSE_LINK_LIMIT;
}

/**
 * The force engine mutates the objects it receives (x/y/vx/vy, link endpoints
 * become node references), so it must never see React Query's cached objects.
 */
export function copyGraphData<N extends object, L extends object>(
  nodes: readonly N[],
  links: readonly L[],
): { nodes: N[]; links: L[] } {
  return {
    nodes: nodes.map((node) => ({ ...node })),
    links: links.map((link) => ({ ...link })),
  };
}

export function endpointId(endpoint: unknown): string {
  if (endpoint !== null && typeof endpoint === "object" && "id" in endpoint) {
    return String((endpoint as { id?: unknown }).id ?? "");
  }
  return String(endpoint ?? "");
}

export function touchesMatch(link: LinkLike, matchedIds: ReadonlySet<string>): boolean {
  return matchedIds.has(endpointId(link.source)) || matchedIds.has(endpointId(link.target));
}

/** One photon per synapse; none while dense or when a search dims the link. */
export function particleCount(
  link: LinkLike,
  options: { dense: boolean; matchedIds: ReadonlySet<string> | null },
): number {
  if (options.dense) {
    return 0;
  }
  if (!options.matchedIds) {
    return 1;
  }
  return touchesMatch(link, options.matchedIds) ? 1 : 0;
}

export function linkColor(link: LinkLike, matchedIds: ReadonlySet<string> | null): string {
  const base = link.type === "wiki" ? WIKI_LINK : MARKDOWN_LINK;
  if (!matchedIds) {
    return base;
  }
  return touchesMatch(link, matchedIds) ? base : FAINT_LINK;
}

export function particleColor(link: LinkLike): string {
  return link.type === "wiki" ? "#22d3ee" : "#a78bfa";
}

export interface NeuronPaintOptions {
  x: number;
  y: number;
  radius: number;
  color: string;
  scale: number;
  dense: boolean;
  dimmed: boolean;
  active: boolean;
  highlighted: boolean;
  label: string;
  showLabel: boolean;
}

/** Paints one neuron and its label. Dense graphs skip gradients and blur. */
export function paintNeuron(context: CanvasRenderingContext2D, options: NeuronPaintOptions): void {
  const { x, y, radius, color, scale, dense, dimmed, active, highlighted } = options;
  context.save();
  context.globalAlpha = dimmed ? 0.2 : 1;

  if (dense) {
    // Flat soma plus a ring: no per-frame gradient allocation or shadow blur.
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fill();

    context.strokeStyle = withAlpha(color, 0.9);
    context.lineWidth = 1 / scale;
    context.beginPath();
    context.arc(x, y, radius + 1.5 / scale, 0, TAU);
    context.stroke();
  } else {
    const halo = context.createRadialGradient(x, y, 0, x, y, radius * 2.6);
    halo.addColorStop(0, withAlpha(color, 0.4));
    halo.addColorStop(0.5, withAlpha(color, 0.12));
    halo.addColorStop(1, withAlpha(color, 0));
    context.fillStyle = halo;
    context.beginPath();
    context.arc(x, y, radius * 2.6, 0, TAU);
    context.fill();

    context.shadowColor = color;
    context.shadowBlur = 16;
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fill();
    context.shadowBlur = 0;

    context.fillStyle = "rgba(255, 255, 255, 0.85)";
    context.beginPath();
    context.arc(x, y, radius * 0.32, 0, TAU);
    context.fill();
  }

  if (active || highlighted) {
    context.strokeStyle = active ? "rgba(226, 232, 240, 0.85)" : "rgba(226, 232, 240, 0.55)";
    context.lineWidth = (active ? 1.4 : 1) / scale;
    context.beginPath();
    context.arc(x, y, radius + (active ? 2.5 : 2) / scale, 0, TAU);
    context.stroke();
  }

  if (options.showLabel) {
    context.font = `${Math.max(10 / scale, 2.5)}px "Inter Variable", Inter, system-ui, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "top";
    context.fillStyle = dimmed ? "rgba(203, 213, 225, 0.4)" : "rgba(226, 232, 240, 0.92)";
    context.fillText(options.label, x, y + radius + 3 / scale);
  }

  context.restore();
}

export interface PointerPaintOptions {
  x: number;
  y: number;
  radius: number;
  paintColor: string;
}

/** Paints the invisible hit target the library samples for hover and clicks. */
export function paintPointerArea(
  context: CanvasRenderingContext2D,
  options: PointerPaintOptions,
): void {
  context.fillStyle = options.paintColor;
  context.beginPath();
  context.arc(options.x, options.y, options.radius, 0, TAU);
  context.fill();
}
