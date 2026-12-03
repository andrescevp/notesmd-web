import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GraphLink, GraphNode, GraphResponse } from "../api/types";
import { GraphView } from "../components/GraphView";

const hooks = vi.hoisted(() => ({ useGraph: vi.fn() }));

vi.mock("../api/hooks", () => ({
  useGraph: hooks.useGraph,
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
  onOpenNote.mockReset();
});

describe("GraphView", () => {
  it("shows a loading state while the graph is scanned", () => {
    hooks.useGraph.mockReturnValue(queryResult({ isPending: true, data: undefined }));
    renderView();

    expect(screen.getByTestId("graph-loading")).toBeInTheDocument();
    expect(screen.getByTestId("graph-counts")).toHaveTextContent("Building the vault graph");
    expect(screen.queryByTestId("graph-canvas")).not.toBeInTheDocument();
  });

  it("reports an error and retries the scan", async () => {
    const refetch = vi.fn();
    hooks.useGraph.mockReturnValue(
      queryResult({ isError: true, error: new Error("scan failed"), data: undefined, refetch }),
    );
    renderView();

    expect(screen.getByTestId("graph-error")).toHaveTextContent("Could not build the graph");
    expect(screen.getByTestId("graph-counts")).toHaveTextContent("Graph unavailable");
    expect(screen.getByText("scan failed")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("explains an empty vault", () => {
    hooks.useGraph.mockReturnValue(
      queryResult({ data: { vault: "notes", nodes: [], links: [], truncated: false } }),
    );
    renderView();

    const empty = screen.getByTestId("graph-empty");
    expect(empty).toHaveTextContent("This vault has no markdown notes yet");
    expect(screen.queryByTestId("graph-canvas")).not.toBeInTheDocument();
  });

  it("renders the canvas with every node, link and the filter toolbar", async () => {
    renderView();

    expect(await screen.findByTestId("graph-canvas")).toBeInTheDocument();
    expect(screen.getByTestId("graph-canvas-counts")).toHaveTextContent("4/3");
    expect(screen.getByTestId("graph-canvas")).toHaveAttribute("data-dense", "false");
    const filters = screen.getByTestId("graph-filters");
    expect(within(filters).getByLabelText("Search graph")).toBeInTheDocument();
    expect(within(filters).getByLabelText("Folder")).toBeInTheDocument();
    expect(within(filters).getByLabelText("Tag")).toBeInTheDocument();
    expect(within(filters).getByRole("checkbox", { name: "Orphans only" })).not.toBeChecked();
    expect(screen.getByTestId("graph-counts")).toHaveTextContent("Showing 4 of 4 notes");
    expect(screen.getByTestId("graph-counts")).toHaveTextContent("3 links");
  });

  it("builds folder and tag options from the graph nodes", () => {
    renderView();

    const folder = screen.getByLabelText("Folder");
    const folderOptions = within(folder)
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(folderOptions).toEqual(["All folders", "/ (root)", "Projects", "Templates"]);

    const tag = screen.getByLabelText("Tag");
    const tagOptions = within(tag)
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(tagOptions).toEqual(["All tags", "#demo", "#inbox", "#project", "#template"]);
  });

  it("highlights search matches without removing non-matching nodes", async () => {
    renderView();

    await userEvent.type(screen.getByLabelText("Search graph"), "ALPHA");

    // The whole field stays visible so non-matching neurons can dim.
    expect(screen.getByTestId("graph-canvas-counts")).toHaveTextContent("4/3");
    expect(screen.getByTestId("graph-canvas")).toHaveAttribute("data-matched", "Projects/Alpha.md");
    expect(screen.getByTestId("graph-counts")).toHaveTextContent("Showing 4 of 4 notes");
    expect(screen.getByTestId("graph-counts")).toHaveTextContent("1 match for “ALPHA”");
  });

  it("accepts the #tag form the placeholder advertises", async () => {
    renderView();

    await userEvent.type(screen.getByLabelText("Search graph"), "#DEMO");

    expect(screen.getByTestId("graph-canvas")).toHaveAttribute(
      "data-matched",
      "Inbox.md,Projects/Beta.md",
    );
    expect(screen.getByTestId("graph-counts")).toHaveTextContent("2 matches for “#DEMO”");
  });

  it("lists the filtered notes as keyboard-reachable buttons", async () => {
    renderView();

    const list = await screen.findByTestId("graph-node-list");
    await userEvent.click(within(list).getByText("Notes in this view (4)"));

    await userEvent.click(within(list).getByRole("button", { name: /Daily/ }));
    expect(onOpenNote).toHaveBeenCalledWith("Templates/Daily.md");
  });

  it("caps the node list and flags a dense graph", async () => {
    const nodes = Array.from({ length: 650 }, (_, index) => ({
      ...NODES[0],
      id: `Note${index}.md`,
      path: `Note${index}.md`,
      name: `Note${index}.md`,
      title: `Note ${index}`,
    }));
    hooks.useGraph.mockReturnValue(
      queryResult({ data: { vault: "notes", nodes, links: [], truncated: false } }),
    );
    renderView();

    const list = await screen.findByTestId("graph-node-list");
    await userEvent.click(within(list).getByText("Notes in this view (650)"));

    expect(within(list).getAllByRole("button")).toHaveLength(200);
    expect(list).toHaveTextContent("First 200 of 650 notes");
    expect(screen.getByTestId("graph-canvas")).toHaveAttribute("data-dense", "true");
  });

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

  it("warns when the server capped the graph", () => {
    hooks.useGraph.mockReturnValue(queryResult({ data: { ...GRAPH, truncated: true } }));
    renderView();

    expect(screen.getByTestId("graph-truncated")).toHaveTextContent("incomplete");
  });
});
