import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GraphLink, GraphNode, GraphResponse } from "../api/types";
import { GraphView } from "../components/GraphView";

const hooks = vi.hoisted(() => ({ useGraph: vi.fn() }));
const webgl = vi.hoisted(() => ({ supportsWebGL: vi.fn(() => false) }));
const canvas3d = vi.hoisted(() => ({ shouldThrow: false }));

vi.mock("../api/hooks", () => ({
  useGraph: hooks.useGraph,
}));

// The real probe opens a canvas; the view only needs the boolean decision.
vi.mock("../lib/webgl", () => ({
  supportsWebGL: webgl.supportsWebGL,
}));

interface CanvasProps {
  nodes: GraphNode[];
  links: GraphLink[];
  matchedIds: ReadonlySet<string> | null;
  dense: boolean;
  onOpenNode: (path: string) => void;
}

// jsdom cannot paint a WebGL/2D force canvas, so the engine is replaced by a
// probe that exposes what the view decided to render.
vi.mock("../components/GraphCanvas", () => ({
  default: ({ nodes, links, matchedIds, dense, onOpenNode }: CanvasProps) => (
    <div
      data-testid="graph-canvas"
      data-matched={matchedIds ? [...matchedIds].join(",") : ""}
      data-dense={dense ? "true" : "false"}
    >
      <span data-testid="graph-canvas-counts">{`${nodes.length}/${links.length}`}</span>
      {nodes.map((node) => (
        <button key={node.id} type="button" onClick={() => onOpenNode(node.path)}>
          {node.title}
        </button>
      ))}
    </div>
  ),
}));

vi.mock("../components/GraphCanvas3D", () => ({
  default: ({ nodes, links, dense, onOpenNode }: CanvasProps) => {
    if (canvas3d.shouldThrow) {
      throw new Error("WebGL context creation failed");
    }
    return (
      <div data-testid="graph-canvas-3d" data-dense={dense ? "true" : "false"}>
        <span data-testid="graph-canvas-3d-counts">{`${nodes.length}/${links.length}`}</span>
        {nodes.map((node) => (
          <button key={node.id} type="button" onClick={() => onOpenNode(node.path)}>
            {node.title}
          </button>
        ))}
      </div>
    );
  },
}));

const NODES: GraphNode[] = [
  {
    id: "Inbox.md",
    path: "Inbox.md",
    name: "Inbox.md",
    title: "Inbox",
    folder: "",
    tags: ["inbox", "demo"],
    size: 100,
    modified: "2026-12-02T18:00:00Z",
  },
  {
    id: "Projects/Alpha.md",
    path: "Projects/Alpha.md",
    name: "Alpha.md",
    title: "Alpha",
    folder: "Projects",
    tags: ["project"],
    size: 200,
    modified: "2026-12-02T18:00:00Z",
  },
  {
    id: "Projects/Beta.md",
    path: "Projects/Beta.md",
    name: "Beta.md",
    title: "Beta",
    folder: "Projects",
    tags: ["project", "demo"],
    size: 300,
    modified: "2026-12-02T18:00:00Z",
  },
  {
    id: "Templates/Daily.md",
    path: "Templates/Daily.md",
    name: "Daily.md",
    title: "Daily",
    folder: "Templates",
    tags: ["template"],
    size: 50,
    modified: "2026-12-02T18:00:00Z",
  },
];

const LINKS: GraphLink[] = [
  { source: "Inbox.md", target: "Projects/Alpha.md", type: "wiki" },
  { source: "Inbox.md", target: "Projects/Beta.md", type: "wiki" },
  { source: "Projects/Beta.md", target: "Inbox.md", type: "markdown" },
];

const GRAPH: GraphResponse = { vault: "notes", nodes: NODES, links: LINKS, truncated: false };

function queryResult(overrides: Record<string, unknown> = {}) {
  return {
    isPending: false,
    isError: false,
    error: null,
    data: GRAPH,
    refetch: vi.fn(),
    ...overrides,
  };
}

const onOpenNote = vi.fn();

function renderView() {
  return render(<GraphView vault="notes" onOpenNote={onOpenNote} />);
}

beforeEach(() => {
  hooks.useGraph.mockReturnValue(queryResult());
  webgl.supportsWebGL.mockReturnValue(false);
  canvas3d.shouldThrow = false;
  localStorage.clear();
  onOpenNote.mockReset();
});

describe("GraphView 3D and filters", () => {
  it("resets a folder filter that disappears after a refetch", async () => {
    const { rerender } = renderView();
    await userEvent.selectOptions(screen.getByLabelText("Folder"), "Projects");
    expect(screen.getByLabelText("Folder")).toHaveValue("Projects");

    const remaining = NODES.filter((node) => node.folder !== "Projects");
    hooks.useGraph.mockReturnValue(
      queryResult({ data: { vault: "notes", nodes: remaining, links: [], truncated: false } }),
    );
    rerender(<GraphView vault="notes" onOpenNote={onOpenNote} />);

    await waitFor(() => expect(screen.getByLabelText("Folder")).toHaveValue("*"));
    expect(screen.getByTestId("graph-canvas-counts")).toHaveTextContent("2/0");
  });

  it("filters by folder, tag and orphans, then resets every filter", async () => {
    renderView();

    await userEvent.selectOptions(screen.getByLabelText("Folder"), "Projects");
    expect(screen.getByTestId("graph-canvas-counts")).toHaveTextContent("2/0");
    expect(screen.getByTestId("graph-counts")).toHaveTextContent("2 orphans");

    await userEvent.selectOptions(screen.getByLabelText("Folder"), "*");
    await userEvent.selectOptions(screen.getByLabelText("Tag"), "demo");
    expect(screen.getByTestId("graph-canvas-counts")).toHaveTextContent("2/2");

    await userEvent.selectOptions(screen.getByLabelText("Tag"), "*");
    await userEvent.click(screen.getByRole("checkbox", { name: "Orphans only" }));
    expect(screen.getByTestId("graph-canvas-counts")).toHaveTextContent("1/0");
    expect(screen.getByTestId("graph-counts")).toHaveTextContent("Showing 1 of 4 notes · 0 links");

    await userEvent.type(screen.getByLabelText("Search graph"), "daily");
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByLabelText("Search graph")).toHaveValue("");
    expect(screen.getByLabelText("Folder")).toHaveValue("*");
    expect(screen.getByLabelText("Tag")).toHaveValue("*");
    expect(screen.getByRole("checkbox", { name: "Orphans only" })).not.toBeChecked();
    expect(screen.getByTestId("graph-canvas-counts")).toHaveTextContent("4/3");
  });

  it("keeps the neuron field visible when a search matches nothing", async () => {
    renderView();

    await userEvent.type(screen.getByLabelText("Search graph"), "no such note");
    expect(screen.getByTestId("graph-counts")).toHaveTextContent("0 matches for “no such note”");
    expect(screen.queryByTestId("graph-empty")).not.toBeInTheDocument();
    expect(screen.getByTestId("graph-canvas")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /^Reset$/ }));
    expect(await screen.findByTestId("graph-canvas")).toBeInTheDocument();
  });

  it("opens the clicked note", async () => {
    renderView();

    await userEvent.click(await screen.findByRole("button", { name: "Alpha" }));
    expect(onOpenNote).toHaveBeenCalledWith("Projects/Alpha.md");
  });

  it("prefers the 3D radiography canvas when WebGL is available", async () => {
    webgl.supportsWebGL.mockReturnValue(true);
    renderView();

    expect(await screen.findByTestId("graph-canvas-3d")).toBeInTheDocument();
    expect(screen.queryByTestId("graph-canvas")).not.toBeInTheDocument();
    expect(screen.getByTestId("graph-mode")).toHaveTextContent("3D radiography");
    expect(screen.getByTestId("graph-canvas-3d-counts")).toHaveTextContent("4/3");
  });

  it("falls back to the 2D canvas when WebGL is unavailable", async () => {
    renderView();

    expect(await screen.findByTestId("graph-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("graph-canvas-3d")).not.toBeInTheDocument();
    expect(screen.getByTestId("graph-mode")).toHaveTextContent("2D fallback");
    expect(screen.queryByTestId("graph-mode-toggle")).not.toBeInTheDocument();
  });

  it("honours a persisted 2D choice even when WebGL is available", async () => {
    webgl.supportsWebGL.mockReturnValue(true);
    localStorage.setItem("notesmd-graph-mode", "2d");
    renderView();

    expect(await screen.findByTestId("graph-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("graph-canvas-3d")).not.toBeInTheDocument();
    expect(screen.getByTestId("graph-mode")).toHaveTextContent("2D fallback");
    expect(screen.getByTestId("graph-mode-toggle")).toHaveTextContent("Use 3D");
  });

  it("switches renderer from the toolbar and remembers the choice", async () => {
    webgl.supportsWebGL.mockReturnValue(true);
    renderView();

    await userEvent.click(await screen.findByRole("button", { name: "Use 2D" }));
    expect(await screen.findByTestId("graph-canvas")).toBeInTheDocument();
    expect(screen.getByTestId("graph-mode")).toHaveTextContent("2D fallback");
    expect(localStorage.getItem("notesmd-graph-mode")).toBe("2d");

    await userEvent.click(screen.getByRole("button", { name: "Use 3D" }));
    expect(await screen.findByTestId("graph-canvas-3d")).toBeInTheDocument();
    expect(screen.getByTestId("graph-mode")).toHaveTextContent("3D radiography");
    expect(localStorage.getItem("notesmd-graph-mode")).toBe("3d");
  });

  it("falls back to the 2D canvas when the 3D renderer throws", async () => {
    webgl.supportsWebGL.mockReturnValue(true);
    canvas3d.shouldThrow = true;
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    renderView();

    expect(await screen.findByTestId("graph-3d-fallback")).toHaveTextContent("3D renderer failed");
    expect(screen.getByTestId("graph-canvas")).toBeInTheDocument();
    expect(screen.getByTestId("graph-view")).toBeInTheDocument();
    expect(screen.getByTestId("graph-canvas-counts")).toHaveTextContent("4/3");
    expect(errorSpy).toHaveBeenCalled();

    canvas3d.shouldThrow = false;
    await userEvent.click(screen.getByRole("button", { name: "Retry 3D" }));
    expect(await screen.findByTestId("graph-canvas-3d")).toBeInTheDocument();
    expect(screen.queryByTestId("graph-3d-fallback")).not.toBeInTheDocument();
  });
});
