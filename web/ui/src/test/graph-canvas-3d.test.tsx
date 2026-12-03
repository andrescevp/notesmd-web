import { act, render, screen } from "@testing-library/react";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GraphLink, GraphNode } from "../api/types";
import { GraphCanvas3D } from "../components/GraphCanvas3D";
import { createBrainScene, disposeBrainScene } from "../lib/brain-scene";

const mock = vi.hoisted(() => ({
  props: null as Record<string, unknown> | null,
  scene: { add: vi.fn() },
  shell: { rotation: { y: 0 }, scale: { setScalar: vi.fn() }, parent: null as null },
  api: { cameraPosition: vi.fn(), zoomToFit: vi.fn(), scene: vi.fn(), refresh: vi.fn() },
}));

// WebGL and a real renderer do not exist in jsdom: capture the props the
// component hands to the engine instead, so its contract stays locked.
vi.mock("react-force-graph-3d", async () => {
  const React = await import("react");
  const Mock = React.forwardRef<unknown, Record<string, unknown>>((props, ref) => {
    mock.props = props;
    if (ref && typeof ref === "object") {
      (ref as { current: unknown }).current = mock.api;
    }
    return React.createElement("div", { "data-testid": "force-graph-3d" });
  });
  Mock.displayName = "ForceGraph3DMock";
  return { default: Mock };
});

// The shell is a Three.js object graph; the scene contract is asserted here and
// the geometry itself is covered by brain-scene.test.ts with the real library.
vi.mock("../lib/brain-scene", () => ({
  BRAIN_RADIUS: 120,
  createBrainScene: vi.fn(),
  disposeBrainScene: vi.fn(),
}));

function node(id: string, title: string, folder = "", tags: string[] = []): GraphNode {
  return {
    id,
    path: id,
    name: id,
    title,
    folder,
    tags,
    size: 1,
    modified: "2026-12-02T18:00:00Z",
  };
}

const NODES = [node("a.md", "A"), node("b.md", "B", "Projects"), node("c.md", "C")];
const LINKS: GraphLink[] = [{ source: "a.md", target: "b.md", type: "wiki" }];
const onOpenNode = vi.fn();

type Sized = { clientWidth: number; clientHeight: number };

function prop(name: string): unknown {
  const value = mock.props?.[name];
  if (value === undefined) {
    throw new Error(`GraphCanvas3D did not pass ${name}`);
  }
  return value;
}

function renderCanvas3D(
  nodes: GraphNode[],
  links: GraphLink[],
  matchedIds: ReadonlySet<string> | null = null,
  dense = false,
) {
  return render(
    <GraphCanvas3D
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
  mock.scene.add.mockClear();
  mock.shell.scale.setScalar.mockClear();
  mock.api.scene.mockReturnValue(mock.scene);
  vi.mocked(createBrainScene).mockReturnValue(mock.shell as unknown as THREE.Group);
  vi.mocked(disposeBrainScene).mockClear();
  onOpenNode.mockReset();
  // jsdom has no 2D canvas; a stub keeps the cached glow texture buildable.
  const gradient = { addColorStop: vi.fn() };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    createRadialGradient: () => gradient,
    fillRect: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
});

afterEach(() => {
  delete (HTMLElement.prototype as unknown as Partial<Sized>).clientWidth;
  delete (HTMLElement.prototype as unknown as Partial<Sized>).clientHeight;
});

describe("GraphCanvas3D", () => {
  it("mounts the 3D engine with copied data, the dark background and the list reference", () => {
    renderCanvas3D(NODES, LINKS);

    expect(screen.getByTestId("force-graph-3d")).toBeInTheDocument();
    const canvas = screen.getByTestId("graph-canvas");
    expect(canvas).toHaveAttribute("role", "img");
    expect(canvas).toHaveAttribute("aria-describedby", "graph-node-list-id");

    expect(prop("backgroundColor")).toBe("#02040a");
    expect(prop("nodeId")).toBe("id");
    expect(prop("width")).toBe(800);
    expect(prop("height")).toBe(600);
    expect(prop("enableNavigationControls")).toBe(true);

    const data = prop("graphData") as { nodes: GraphNode[]; links: GraphLink[] };
    expect(data.nodes).toHaveLength(3);
    expect(data.nodes[0]).not.toBe(NODES[0]);
    expect(data.links[0]).not.toBe(LINKS[0]);

    (data.nodes[0] as GraphNode & { x?: number }).x = 12;
    (data.links[0] as { source: unknown }).source = data.nodes[0];
    expect(NODES[0]).not.toHaveProperty("x");
    expect(LINKS[0].source).toBe("a.md");
  });

  it("disables the library HTML tooltip", () => {
    renderCanvas3D(NODES, LINKS);
    const nodeLabel = prop("nodeLabel") as (node: GraphNode) => string;

    expect(nodeLabel(NODES[0])).toBe("");
  });

  it("adds the brain shell to the scene and disposes it on unmount", () => {
    const { unmount } = renderCanvas3D(NODES, LINKS);

    expect(createBrainScene).toHaveBeenCalledTimes(1);
    expect(mock.api.scene).toHaveBeenCalled();
    expect(mock.scene.add).toHaveBeenCalledWith(mock.shell);

    unmount();
    expect(disposeBrainScene).toHaveBeenCalledWith(mock.shell);
  });

  it("paints a glowing neuron sprite per node, sized by degree", () => {
    renderCanvas3D(NODES, LINKS);
    const sprite = (id: string) => {
      const build = prop("nodeThreeObject") as (node: GraphNode) => THREE.Object3D;
      return build(NODES.find((entry) => entry.id === id) as GraphNode) as THREE.Sprite;
    };

    const hub = sprite("a.md");
    expect(hub.isSprite).toBe(true);
    const material = hub.material as THREE.SpriteMaterial;
    expect(material.transparent).toBe(true);
    expect(material.blending).toBe(THREE.AdditiveBlending);
    expect(material.map).not.toBeNull();
    expect(hub.scale.x).toBeGreaterThan(10);

    // Every sprite owns its texture so the engine can dispose node rebuilds.
    const other = sprite("b.md").material as THREE.SpriteMaterial;
    expect(other.map).not.toBeNull();
    expect(other.map).not.toBe(material.map);
  });

  it("brightens search matches and dims the rest", () => {
    renderCanvas3D(NODES, LINKS, new Set(["b.md"]));
    const build = prop("nodeThreeObject") as (node: GraphNode) => THREE.Sprite;
    const opacity = (id: string) =>
      (build(NODES.find((n) => n.id === id) as GraphNode).material as THREE.SpriteMaterial).opacity;

    expect(opacity("b.md")).toBe(1);
    expect(opacity("a.md")).toBeLessThan(0.3);
  });

  it("keeps dense graphs on the engine's cheap default nodes", () => {
    renderCanvas3D(NODES, LINKS, null, true);

    expect(mock.props?.nodeThreeObject).toBeUndefined();
    const color = prop("nodeColor") as (node: GraphNode) => string;
    expect(color(NODES[1])).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("opens the clicked node by path", () => {
    renderCanvas3D(NODES, LINKS);
    act(() =>
      (prop("onNodeClick") as (node: { id: string; path: string }) => void)({
        id: "b.md",
        path: "b.md",
      }),
    );

    expect(onOpenNode).toHaveBeenCalledWith("b.md");
  });

  it("centers a one- or two-node graph instead of zooming to fit a point", () => {
    renderCanvas3D([NODES[0]], []);
    act(() => (prop("onEngineStop") as () => void)());

    expect(mock.api.cameraPosition).toHaveBeenCalledWith(
      { x: 0, y: 0, z: 260 },
      { x: 0, y: 0, z: 0 },
      300,
    );
    expect(mock.api.zoomToFit).not.toHaveBeenCalled();
  });

  it("fits a normal graph when the engine settles", () => {
    renderCanvas3D(NODES, LINKS);
    act(() => (prop("onEngineStop") as () => void)());

    expect(mock.api.zoomToFit).toHaveBeenCalledWith(600, 70);
  });

  it("grows the shell around the settled neuron cloud", () => {
    const spread = NODES.map((entry) => ({ ...entry, x: 300, y: 0, z: 0 }));
    renderCanvas3D(spread, LINKS);
    act(() => (prop("onEngineStop") as () => void)());

    expect(mock.shell.scale.setScalar).toHaveBeenCalledWith(expect.closeTo(2.8));
  });

  it("gates particles on density and on the search match", () => {
    const { rerender } = renderCanvas3D(NODES, LINKS);
    const particles = () => prop("linkDirectionalParticles") as (link: GraphLink) => number;

    expect(particles()(LINKS[0])).toBe(1);
    rerender(
      <GraphCanvas3D
        nodes={NODES}
        links={LINKS}
        matchedIds={new Set(["Elsewhere.md"])}
        dense={false}
        onOpenNode={onOpenNode}
      />,
    );
    expect(particles()(LINKS[0])).toBe(0);

    rerender(
      <GraphCanvas3D nodes={NODES} links={LINKS} matchedIds={null} dense onOpenNode={onOpenNode} />,
    );
    expect(particles()(LINKS[0])).toBe(0);
  });

  it("honours prefers-reduced-motion for particles, camera moves and the spin", () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const raf = vi.spyOn(window, "requestAnimationFrame");
    renderCanvas3D(NODES, LINKS);

    act(() => (prop("onEngineStop") as () => void)());
    const particles = prop("linkDirectionalParticles") as (link: GraphLink) => number;

    expect(mock.api.zoomToFit).toHaveBeenCalledWith(0, 70);
    expect(particles(LINKS[0])).toBe(0);
    expect(raf).not.toHaveBeenCalled();
    expect(mock.shell.rotation.y).toBe(0);
  });
});
