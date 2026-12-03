import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  currentLocation,
  currentNavigationType,
  installRoutingFetch,
  navigationCount,
  renderRouted,
} from "./routing-harness";

// The force engine needs layout and a canvas; the route wiring only needs the
// node callbacks, so the engine is replaced with a probe.
vi.mock("../components/GraphCanvas", () => ({
  default: ({
    nodes,
    onOpenNode,
  }: {
    nodes: { id: string; title: string; path: string }[];
    onOpenNode: (path: string) => void;
  }) => (
    <div data-testid="graph-canvas">
      {nodes.map((node) => (
        <button key={node.id} type="button" onClick={() => onOpenNode(node.path)}>
          {node.title}
        </button>
      ))}
    </div>
  ),
}));

describe("direct URLs", () => {
  it("opens a note from a direct URL and points the tree at its folder", async () => {
    const calls = installRoutingFetch();
    renderRouted("/v/notes/note/Projects/Plan.md");

    expect(await screen.findByRole("heading", { level: 2, name: "Plan.md" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 1, name: "Plan" })).toBeInTheDocument();
    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(breadcrumb).getByRole("button", { name: "Projects" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const treeCalls = calls.filter(({ url }) => url.pathname.endsWith("/tree"));
    expect(treeCalls.at(-1)?.url.searchParams.get("path")).toBe("Projects");
  });

  it("opens a file preview from a direct URL", async () => {
    installRoutingFetch();
    renderRouted("/v/notes/file/assets/chart.png");

    expect(await screen.findByTestId("file-view")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "chart.png" })).toHaveAttribute(
      "src",
      "/api/vaults/notes/file?path=assets%2Fchart.png",
    );
    expect(currentLocation()).toBe("/v/notes/file/assets/chart.png");
  });

  it("restores a direct search URL, its query and its page", async () => {
    const calls = installRoutingFetch();
    renderRouted("/v/notes/search?q=term&page=2");

    expect(await screen.findByTestId("search-input")).toHaveValue("term");
    expect(await screen.findByTestId("search-snippet")).toHaveTextContent("second page term");
    const searchCalls = calls.filter(({ url }) => url.pathname.endsWith("/search"));
    expect(searchCalls.at(-1)?.url.searchParams.get("q")).toBe("term");
    expect(searchCalls.at(-1)?.url.searchParams.get("page")).toBe("2");

    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    await waitFor(() => expect(currentLocation()).toBe("/v/notes/search?q=term&page=1"));
    expect(await screen.findByTestId("search-snippet")).toHaveTextContent("the term here");
    expect(screen.getByTestId("search-input")).toHaveValue("term");
  });

  it("closes the graph with replace so Back never reopens it", async () => {
    installRoutingFetch();
    renderRouted("/v/notes/note/Inbox.md");

    await screen.findByTestId("note-view");
    const graphButton = screen.getByTestId("graph-button");
    await waitFor(() => expect(graphButton).toBeEnabled());

    await userEvent.click(graphButton);
    expect(await screen.findByTestId("graph-view")).toBeInTheDocument();
    expect(currentLocation()).toBe("/v/notes/graph");
    expect(currentNavigationType()).toBe("PUSH");

    await userEvent.click(graphButton);
    expect(await screen.findByTestId("note-view")).toBeInTheDocument();
    expect(currentLocation()).toBe("/v/notes/note/Inbox.md");
    expect(currentNavigationType()).toBe("REPLACE");

    // Back reaches the note entry underneath, never the closed graph entry.
    await userEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(currentLocation()).toBe("/v/notes/note/Inbox.md");
    expect(screen.queryByTestId("graph-view")).not.toBeInTheDocument();
  });

  it("opens a graph node as a note URL", async () => {
    installRoutingFetch();
    renderRouted("/v/notes/graph");

    await userEvent.click(await screen.findByRole("button", { name: "Inbox" }));
    expect(await screen.findByTestId("note-view")).toBeInTheDocument();
    expect(currentLocation()).toBe("/v/notes/note/Inbox.md");
  });

  it("returns from a direct graph URL to the canonical vault root", async () => {
    installRoutingFetch();
    renderRouted("/v/notes/graph");

    await screen.findByTestId("graph-view");
    await userEvent.click(screen.getByTestId("graph-button"));

    await waitFor(() => expect(currentLocation()).toBe("/v/notes"));
    expect(currentNavigationType()).toBe("REPLACE");
    expect(screen.queryByTestId("graph-view")).not.toBeInTheDocument();
  });

  it("replaces an unknown vault exactly once for a note deep link", async () => {
    installRoutingFetch();
    renderRouted("/v/bogus/note/Inbox.md");

    expect(await screen.findByTestId("note-view")).toBeInTheDocument();
    await waitFor(() => expect(currentLocation()).toBe("/v/notes/note/Inbox.md"));
    expect(currentNavigationType()).toBe("REPLACE");
    await waitFor(() => expect(navigationCount()).toBe("1"));

    // The unknown vault was replaced, not pushed: back cannot return to it.
    await userEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(currentLocation()).toBe("/v/notes/note/Inbox.md");
  });

  it("keeps a file deep link while replacing the unknown vault", async () => {
    installRoutingFetch();
    renderRouted("/v/bogus/file/assets/chart.png");

    expect(await screen.findByTestId("file-view")).toBeInTheDocument();
    await waitFor(() => expect(currentLocation()).toBe("/v/notes/file/assets/chart.png"));
    expect(currentNavigationType()).toBe("REPLACE");
    expect(screen.getByRole("img", { name: "chart.png" })).toBeInTheDocument();
  });

  it("keeps a search deep link, query and page while replacing the unknown vault", async () => {
    installRoutingFetch();
    renderRouted("/v/bogus/search?q=term&page=2");

    expect(await screen.findByTestId("search-snippet")).toHaveTextContent("second page term");
    await waitFor(() => expect(currentLocation()).toBe("/v/notes/search?q=term&page=2"));
    expect(currentNavigationType()).toBe("REPLACE");
    expect(screen.getByTestId("search-input")).toHaveValue("term");
  });

  it("sends the site root to the default vault with a single replace", async () => {
    installRoutingFetch();
    renderRouted("/");

    await waitFor(() => expect(currentLocation()).toBe("/v/notes"));
    expect(await screen.findByRole("button", { name: "Inbox.md" })).toBeInTheDocument();
    expect(screen.getByTestId("vault-select")).toHaveValue("notes");
    expect(currentNavigationType()).toBe("REPLACE");
    await waitFor(() => expect(navigationCount()).toBe("1"));

    // A replace at the first entry leaves nothing to go back to.
    await userEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(currentLocation()).toBe("/v/notes");
  });
});
