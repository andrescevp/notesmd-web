import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GraphLink, GraphNode } from "../api/types";
import {
  errorResponse,
  HEALTH_WRITABLE,
  installFetch,
  jsonResponse,
  noteResponse,
  ROOT_ENTRIES,
  renderApp,
  treeResponse,
  VAULTS,
} from "./fixtures";

interface CanvasProps {
  nodes: GraphNode[];
  links: GraphLink[];
  matchedIds: ReadonlySet<string> | null;
  dense: boolean;
  onOpenNode: (path: string) => void;
}

// The real force canvas needs layout and a 2D context, so the graph pane is
// exercised through a probe; the engine itself is covered by the browser pass.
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

const GRAPH = {
  vault: "notes",
  nodes: [
    {
      id: "Inbox.md",
      path: "Inbox.md",
      name: "Inbox.md",
      title: "Inbox",
      folder: "",
      tags: ["inbox"],
      size: 812,
      modified: "2026-12-02T18:00:00Z",
    },
    {
      id: "Projects/Alpha.md",
      path: "Projects/Alpha.md",
      name: "Alpha.md",
      title: "Alpha",
      folder: "Projects",
      tags: ["project"],
      size: 400,
      modified: "2026-12-02T18:00:00Z",
    },
  ],
  links: [{ source: "Inbox.md", target: "Projects/Alpha.md", type: "wiki" }],
  truncated: false,
};

function installVaultFetch() {
  return installFetch(({ url, method }) => {
    if (url.pathname === "/api/health") {
      return jsonResponse(HEALTH_WRITABLE);
    }
    if (url.pathname === "/api/vaults") {
      return jsonResponse(VAULTS);
    }
    if (url.pathname === "/api/vaults/notes/tree") {
      return jsonResponse(treeResponse(ROOT_ENTRIES));
    }
    if (url.pathname === "/api/vaults/notes/graph") {
      return jsonResponse(GRAPH);
    }
    if (url.pathname === "/api/vaults/notes/note" && method === "GET") {
      return jsonResponse(noteResponse(url.searchParams.get("path") ?? "", "Plain note body."));
    }
    if (url.pathname === "/api/vaults/work/tree") {
      return jsonResponse(treeResponse([], ""));
    }
    if (url.pathname === "/api/vaults/notes/search") {
      return jsonResponse({
        vault: "notes",
        query: url.searchParams.get("q") ?? "",
        page: 1,
        pageSize: 25,
        total: 0,
        hasMore: false,
        results: [],
      });
    }
    return errorResponse(404, "not_found", `unexpected ${method} ${url.pathname}`);
  });
}

async function openGraph() {
  const button = await screen.findByTestId("graph-button");
  await waitFor(() => expect(button).toBeEnabled());
  await userEvent.click(button);
  return button;
}

beforeEach(() => {
  installVaultFetch();
});

describe("graph view integration", () => {
  it("keeps the graph button disabled until a vault is selected", async () => {
    installFetch(({ url }) => {
      if (url.pathname === "/api/health") {
        return jsonResponse(HEALTH_WRITABLE);
      }
      if (url.pathname === "/api/vaults") {
        return jsonResponse({ vaults: [], default: "" });
      }
      return errorResponse(404, "not_found", `unexpected ${url.pathname}`);
    });

    renderApp();

    const button = await screen.findByTestId("graph-button");
    expect(button).toBeDisabled();
  });

  it("toggles the main pane between the note view and the graph", async () => {
    renderApp();

    const button = await screen.findByTestId("graph-button");
    await waitFor(() => expect(button).toBeEnabled());

    await userEvent.click(button);
    expect(await screen.findByTestId("graph-view")).toBeInTheDocument();
    expect(await screen.findByTestId("graph-canvas-counts")).toHaveTextContent("2/1");
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Back to note view" })).toBeInTheDocument();

    await userEvent.click(button);
    expect(screen.queryByTestId("graph-view")).not.toBeInTheDocument();
    expect(screen.getByText("Select a note or file")).toBeInTheDocument();
  });

  it("opens a note from the graph and returns to the note view", async () => {
    renderApp();

    await openGraph();
    await userEvent.click(await screen.findByRole("button", { name: "Inbox" }));

    expect(await screen.findByTestId("note-view")).toBeInTheDocument();
    expect(screen.queryByTestId("graph-view")).not.toBeInTheDocument();
  });

  it("returns to the note view when a search runs from the graph", async () => {
    renderApp();

    await openGraph();
    await userEvent.type(screen.getByTestId("search-input"), "anything");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(await screen.findByTestId("search-results")).toBeInTheDocument();
    expect(screen.queryByTestId("graph-view")).not.toBeInTheDocument();
  });

  it("resets to the note view when another vault is selected", async () => {
    renderApp();

    await openGraph();
    expect(await screen.findByTestId("graph-view")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByTestId("vault-select"), "work");

    await waitFor(() => expect(screen.queryByTestId("graph-view")).not.toBeInTheDocument());
    expect(screen.getByTestId("vault-select")).toHaveValue("work");
  });

  it("refetches the graph after a note is created from the graph view", async () => {
    let created = false;
    const GAMMA = {
      id: "Gamma.md",
      path: "Gamma.md",
      name: "Gamma.md",
      title: "Gamma",
      folder: "",
      tags: [],
      size: 5,
      modified: "2026-12-02T18:00:00Z",
    };
    const calls = installFetch(({ url, method }) => {
      if (url.pathname === "/api/health") {
        return jsonResponse(HEALTH_WRITABLE);
      }
      if (url.pathname === "/api/vaults") {
        return jsonResponse(VAULTS);
      }
      if (url.pathname === "/api/vaults/notes/tree") {
        return jsonResponse(treeResponse(ROOT_ENTRIES));
      }
      if (url.pathname === "/api/vaults/notes/graph") {
        return jsonResponse({
          ...GRAPH,
          nodes: created ? [...GRAPH.nodes, GAMMA] : GRAPH.nodes,
          links: GRAPH.links,
        });
      }
      if (url.pathname === "/api/vaults/notes/notes" && method === "POST") {
        created = true;
        return jsonResponse({ ok: true, vault: "notes", name: "Gamma" }, 201);
      }
      return errorResponse(404, "not_found", `unexpected ${method} ${url.pathname}`);
    });

    renderApp();
    await openGraph();
    expect(await screen.findByTestId("graph-canvas-counts")).toHaveTextContent("2/1");

    await userEvent.click(screen.getByRole("button", { name: /new note/i }));
    const dialog = await screen.findByRole("dialog", { name: "New note" });
    await userEvent.type(within(dialog).getByLabelText("Note name"), "Gamma");
    await userEvent.type(within(dialog).getByLabelText("Content"), "hello");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create note" }));

    await waitFor(() => expect(screen.getByTestId("graph-canvas-counts")).toHaveTextContent("3/1"));
    expect(
      calls.filter((call) => call.url.pathname === "/api/vaults/notes/graph").length,
    ).toBeGreaterThanOrEqual(2);
  });
});
