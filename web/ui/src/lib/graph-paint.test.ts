import { describe, expect, it, vi } from "vitest";

import type { GraphLink, GraphNode } from "../api/types";
import {
  copyGraphData,
  DENSE_LINK_LIMIT,
  DENSE_NODE_LIMIT,
  endpointId,
  isDenseGraph,
  linkColor,
  nodeColor,
  nodeRadius,
  paintNeuron,
  paintPointerArea,
  particleCount,
} from "./graph-paint";

const NODE: GraphNode = {
  id: "Projects/Alpha.md",
  path: "Projects/Alpha.md",
  name: "Alpha.md",
  title: "Alpha",
  folder: "Projects",
  tags: ["project"],
  size: 10,
  modified: "2026-12-02T18:00:00Z",
};

const LINK: GraphLink = { source: "Inbox.md", target: "Projects/Alpha.md", type: "wiki" };

function fakeContext() {
  const context = {
    globalAlpha: 1,
    shadowBlur: 0,
    shadowColor: "",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "",
    textBaseline: "",
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  };
  return context as unknown as CanvasRenderingContext2D & typeof context;
}

describe("copyGraphData", () => {
  it("hands the force engine fresh nodes and links", () => {
    const nodes = [NODE];
    const links = [LINK];
    const copy = copyGraphData(nodes, links);

    expect(copy.nodes).not.toBe(nodes);
    expect(copy.links).not.toBe(links);
    expect(copy.nodes[0]).not.toBe(nodes[0]);
    expect(copy.links[0]).not.toBe(links[0]);
    expect(copy.nodes[0]).toEqual(NODE);
  });

  it("keeps the cached objects pristine when the engine mutates its copy", () => {
    const nodes = [NODE];
    const links = [LINK];
    const copy = copyGraphData(nodes, links);

    const forceNode = copy.nodes[0] as GraphNode & { x?: number; __indexColor?: number };
    forceNode.x = 42;
    forceNode.__indexColor = 1;
    (copy.links[0] as { source: unknown }).source = copy.nodes[0];

    expect(nodes[0]).not.toHaveProperty("x");
    expect(nodes[0]).not.toHaveProperty("__indexColor");
    expect(links[0].source).toBe("Inbox.md");
  });
});

describe("dense threshold", () => {
  it("stays sparse up to and including the limits", () => {
    expect(isDenseGraph(DENSE_NODE_LIMIT, DENSE_LINK_LIMIT)).toBe(false);
    expect(isDenseGraph(1, 1)).toBe(false);
  });

  it("switches to the flat paint above either limit", () => {
    expect(isDenseGraph(DENSE_NODE_LIMIT + 1, 0)).toBe(true);
    expect(isDenseGraph(0, DENSE_LINK_LIMIT + 1)).toBe(true);
  });
});

describe("nodeRadius", () => {
  it("grows with degree and caps at the soma ceiling", () => {
    expect(nodeRadius(0)).toBe(3);
    expect(nodeRadius(4)).toBeGreaterThan(nodeRadius(1));
    expect(nodeRadius(10_000)).toBe(9);
  });
});

describe("nodeColor", () => {
  it("is stable per folder and falls back to the first tag", () => {
    expect(nodeColor(NODE)).toBe(nodeColor(NODE));
    expect(nodeColor({ folder: "", tags: ["demo"] })).toMatch(/^#[0-9a-f]{6}$/);
    expect(nodeColor({ folder: "", tags: [] })).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("links and particles", () => {
  it("reads ids from strings, numbers and node objects", () => {
    expect(endpointId("a.md")).toBe("a.md");
    expect(endpointId(7)).toBe("7");
    expect(endpointId({ id: "b.md" })).toBe("b.md");
    expect(endpointId(undefined)).toBe("");
  });

  it("sends no particles for dense graphs", () => {
    expect(particleCount(LINK, { dense: true, matchedIds: null })).toBe(0);
  });

  it("sends one particle per link unless a search dims it", () => {
    expect(particleCount(LINK, { dense: false, matchedIds: null })).toBe(1);
    expect(particleCount(LINK, { dense: false, matchedIds: new Set(["Projects/Alpha.md"]) })).toBe(
      1,
    );
    expect(particleCount(LINK, { dense: false, matchedIds: new Set(["Elsewhere.md"]) })).toBe(0);
  });

  it("keeps matched synapses bright and fades the rest", () => {
    expect(linkColor(LINK, null)).toBe(linkColor({ ...LINK, type: "wiki" }, null));
    expect(linkColor(LINK, new Set(["Inbox.md"]))).toContain("34, 211, 238");
    expect(linkColor(LINK, new Set(["Elsewhere.md"]))).toContain("148, 163, 184");
    expect(linkColor({ ...LINK, type: "markdown" }, null)).toContain("167, 139, 250");
  });
});

describe("paintNeuron", () => {
  const base = {
    x: 10,
    y: 20,
    radius: 4,
    color: "#22d3ee",
    scale: 1,
    dimmed: false,
    active: false,
    highlighted: false,
    label: "Alpha",
    showLabel: false,
  };

  it("paints the glowing soma when the graph is sparse", () => {
    const context = fakeContext();
    paintNeuron(context, { ...base, dense: false });

    expect(context.createRadialGradient).toHaveBeenCalledTimes(1);
    expect(context.shadowBlur).toBe(0); // reset after the soma fill
    expect(context.fill).toHaveBeenCalled();
  });

  it("skips gradients and blur when the graph is dense", () => {
    const context = fakeContext();
    paintNeuron(context, { ...base, dense: true, showLabel: true });

    expect(context.createRadialGradient).not.toHaveBeenCalled();
    expect(context.shadowBlur).toBe(0);
    expect(context.fill).toHaveBeenCalled();
    expect(context.stroke).toHaveBeenCalled();
    expect(context.fillText).toHaveBeenCalledWith("Alpha", 10, 20 + 4 + 3);
  });

  it("dims and rings the node states it is given", () => {
    const context = fakeContext();
    paintNeuron(context, { ...base, dense: true, dimmed: true, highlighted: true });

    expect(context.globalAlpha).toBe(0.2);
    expect(context.stroke).toHaveBeenCalled();
    expect(context.restore).toHaveBeenCalled();
  });
});

describe("paintPointerArea", () => {
  it("paints the hit target with the index colour", () => {
    const context = fakeContext();
    paintPointerArea(context, { x: 1, y: 2, radius: 5, paintColor: "#abcdef" });

    expect(context.fillStyle).toBe("#abcdef");
    expect(context.arc).toHaveBeenCalledWith(1, 2, 5, 0, Math.PI * 2);
    expect(context.fill).toHaveBeenCalledTimes(1);
  });
});
