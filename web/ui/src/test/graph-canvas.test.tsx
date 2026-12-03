import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GraphLink, GraphNode } from "../api/types";
import { GraphCanvas } from "../components/GraphCanvas";

const mock = vi.hoisted(() => ({
  props: null as Record<string, unknown> | null,
  api: { centerAt: vi.fn(), zoom: vi.fn(), zoomToFit: vi.fn() },
}));

// The real engine needs WebGL/canvas layout; capture its props instead so the
// contract with the view (copied data, fit, particles, clicks) stays locked.
vi.mock("react-force-graph-2d", async () => {
  const React = await import("react");
  const Mock = React.forwardRef<unknown, Record<string, unknown>>((props, ref) => {
    mock.props = props;
    if (ref && typeof ref === "object") {
      (ref as { current: unknown }).current = mock.api;
    }
    return React.createElement("div", { "data-testid": "force-graph" });
  });
  Mock.displayName = "ForceGraphMock";
  return { default: Mock };
});

type Sized = { clientWidth: number; clientHeight: number };

function node(id: string, title: string, folder = ""): GraphNode {
  return {
    id,
    path: id,
    name: id,
    title,
    folder,
    tags: [],
    size: 1,
    modified: "2026-12-02T18:00:00Z",
  };
}

const NODES = [node("a.md", "A"), node("b.md", "B", "Projects"), node("c.md", "C")];
const LINKS: GraphLink[] = [{ source: "a.md", target: "b.md", type: "wiki" }];
const onOpenNode = vi.fn();

/** Reads a callback prop and fails loudly if the canvas did not pass it. */
function prop(name: string): unknown {
  const value = mock.props?.[name];
  if (value === undefined) {
    throw new Error(`GraphCanvas did not pass ${name}`);
  }
  return value;
}

function renderCanvas(
  nodes: GraphNode[],
  links: GraphLink[],
  matchedIds: ReadonlySet<string> | null = null,
  dense = false,
) {
  return render(
    <GraphCanvas
      nodes={nodes}
      links={links}
      matchedIds={matchedIds}
      dense={dense}
      describedBy="graph-node-list-id"
      onOpenNode={onOpenNode}
    />,
  );
}

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 800,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 600,
  });
  mock.props = null;
  for (const fn of Object.values(mock.api)) {
    fn.mockClear();
  }
  onOpenNode.mockReset();
});

afterEach(() => {
  delete (HTMLElement.prototype as unknown as Partial<Sized>).clientWidth;
  delete (HTMLElement.prototype as unknown as Partial<Sized>).clientHeight;
});

describe("GraphCanvas", () => {
  it("mounts the engine with a copy of the query data and the list reference", () => {
    renderCanvas(NODES, LINKS);

    expect(screen.getByTestId("force-graph")).toBeInTheDocument();
    expect(screen.getByTestId("graph-canvas")).toHaveAttribute(
      "aria-describedby",
      "graph-node-list-id",
    );
    const data = mock.props?.graphData as { nodes: GraphNode[]; links: GraphLink[] };
    expect(data.nodes).toHaveLength(3);
    expect(data.nodes[0]).not.toBe(NODES[0]);
    expect(data.links[0]).not.toBe(LINKS[0]);

    // The engine writes x/y and swaps endpoints; the cached objects stay clean.
    (data.nodes[0] as GraphNode & { x?: number }).x = 12;
    (data.links[0] as { source: unknown }).source = data.nodes[0];
    expect(NODES[0]).not.toHaveProperty("x");
    expect(LINKS[0].source).toBe("a.md");
  });

  it("disables the library HTML tooltip", () => {
    renderCanvas(NODES, LINKS);
    const nodeLabel = prop("nodeLabel") as (node: GraphNode) => string;
    expect(nodeLabel(NODES[0])).toBe("");
  });

  it("centers a one- or two-node graph instead of zooming to fit a point", () => {
    renderCanvas([NODES[0]], []);
    act(() => (prop("onEngineStop") as () => void)());

    expect(mock.api.centerAt).toHaveBeenCalledWith(0, 0, 300);
    expect(mock.api.zoom).toHaveBeenCalledWith(1.6, 300);
    expect(mock.api.zoomToFit).not.toHaveBeenCalled();
  });

  it("fits a normal graph when the engine settles", () => {
    renderCanvas(NODES, LINKS);
    act(() => (prop("onEngineStop") as () => void)());

    expect(mock.api.zoomToFit).toHaveBeenCalledWith(500, 70);
  });

  it("opens the clicked node by path", () => {
    renderCanvas(NODES, LINKS);
    act(() =>
      (prop("onNodeClick") as (node: { id: string; path: string }) => void)({
        id: "b.md",
        path: "b.md",
      }),
    );

    expect(onOpenNode).toHaveBeenCalledWith("b.md");
  });

  it("gates particles on density and on the search match", () => {
    const { rerender } = renderCanvas(NODES, LINKS);
    const particles = () => prop("linkDirectionalParticles") as (link: GraphLink) => number;

    expect(particles()(LINKS[0])).toBe(1);
    rerender(
      <GraphCanvas
        nodes={NODES}
        links={LINKS}
        matchedIds={new Set(["Elsewhere.md"])}
        dense={false}
        onOpenNode={onOpenNode}
      />,
    );
    expect(particles()(LINKS[0])).toBe(0);

    rerender(
      <GraphCanvas nodes={NODES} links={LINKS} matchedIds={null} dense onOpenNode={onOpenNode} />,
    );
    expect(particles()(LINKS[0])).toBe(0);
  });

  it("honours prefers-reduced-motion for particles and camera moves", () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    renderCanvas(NODES, LINKS);

    act(() => (prop("onEngineStop") as () => void)());
    const particles = prop("linkDirectionalParticles") as (link: GraphLink) => number;

    expect(mock.api.zoomToFit).toHaveBeenCalledWith(0, 70);
    expect(particles(LINKS[0])).toBe(0);
  });
});
