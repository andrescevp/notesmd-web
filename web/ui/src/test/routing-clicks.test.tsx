import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  currentLocation,
  installRoutingFetch,
  navigationCount,
  renderRouted,
} from "./routing-harness";

describe("click navigation", () => {
  it("changes the URL when a note opens and back restores the browse view", async () => {
    installRoutingFetch();
    renderRouted("/v/notes");

    await userEvent.click(await screen.findByRole("button", { name: "Inbox.md" }));
    expect(await screen.findByTestId("note-view")).toBeInTheDocument();
    expect(currentLocation()).toBe("/v/notes/note/Inbox.md");

    await userEvent.click(screen.getByRole("button", { name: "Go back" }));
    await waitFor(() => expect(screen.queryByTestId("note-view")).not.toBeInTheDocument());
    expect(currentLocation()).toBe("/v/notes");
    expect(await screen.findByRole("button", { name: "Inbox.md" })).toBeInTheDocument();
  });

  it("changes the URL for folders and for the selected vault", async () => {
    installRoutingFetch();
    renderRouted("/v/notes");

    await userEvent.click(await screen.findByRole("button", { name: "Projects" }));
    expect(await screen.findByRole("button", { name: "Plan.md" })).toBeInTheDocument();
    expect(currentLocation()).toBe("/v/notes/browse/Projects");

    // Re-clicking the folder already on screen must not add a history entry.
    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    await waitFor(() => expect(navigationCount()).toBe("1"));
    await userEvent.click(within(breadcrumb).getByRole("button", { name: "Projects" }));
    expect(currentLocation()).toBe("/v/notes/browse/Projects");
    expect(navigationCount()).toBe("1");

    await userEvent.selectOptions(screen.getByTestId("vault-select"), "work");
    await waitFor(() => expect(currentLocation()).toBe("/v/work"));
    expect(screen.getByTestId("vault-select")).toHaveValue("work");
  });

  it("keeps the Root breadcrumb on the canonical vault root", async () => {
    installRoutingFetch();
    renderRouted("/v/notes");

    const breadcrumb = await screen.findByRole("navigation", { name: "Breadcrumb" });
    // Clicking Root at the root is a no-op: no /v/notes/browse second URL and
    // no dead history entry.
    await userEvent.click(within(breadcrumb).getByRole("button", { name: "Root" }));
    expect(currentLocation()).toBe("/v/notes");
    expect(navigationCount()).toBe("0");

    await userEvent.click(await screen.findByRole("button", { name: "Inbox.md" }));
    await screen.findByTestId("note-view");
    await waitFor(() => expect(navigationCount()).toBe("1"));

    // From a note, Root goes to /v/notes (never a second /v/notes/browse URL).
    await userEvent.click(within(breadcrumb).getByRole("button", { name: "Root" }));
    await waitFor(() => expect(currentLocation()).toBe("/v/notes"));
    await waitFor(() => expect(navigationCount()).toBe("2"));

    // Root is already on screen: re-clicking it must not add a history entry.
    await userEvent.click(within(breadcrumb).getByRole("button", { name: "Root" }));
    expect(currentLocation()).toBe("/v/notes");
    expect(navigationCount()).toBe("2");
  });

  it("writes submitted searches and pages into the URL", async () => {
    installRoutingFetch();
    renderRouted("/v/notes");

    const input = await screen.findByLabelText("Search notes");
    await userEvent.type(input, "term");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(await screen.findByTestId("search-results")).toBeInTheDocument();
    expect(currentLocation()).toBe("/v/notes/search?q=term&page=1");

    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByTestId("search-snippet")).toHaveTextContent("second page term");
    expect(currentLocation()).toBe("/v/notes/search?q=term&page=2");

    await userEvent.click(screen.getByRole("button", { name: "Go back" }));
    await waitFor(() => expect(currentLocation()).toBe("/v/notes/search?q=term&page=1"));
    expect(input).toHaveValue("term");
  });

  it("skips re-submitting the same search", async () => {
    installRoutingFetch();
    renderRouted("/v/notes/search?q=term&page=1");

    await screen.findByTestId("search-results");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(currentLocation()).toBe("/v/notes/search?q=term&page=1");
    expect(navigationCount()).toBe("0");
  });

  it("clears a search back to the vault root", async () => {
    installRoutingFetch();
    renderRouted("/v/notes/search?q=term&page=1");

    await screen.findByTestId("search-results");
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));

    await waitFor(() => expect(currentLocation()).toBe("/v/notes"));
    expect(screen.getByTestId("search-input")).toHaveValue("");
    expect(screen.getByText("Select a note or file")).toBeInTheDocument();
  });

  it("opens a search result as a note URL", async () => {
    installRoutingFetch();
    renderRouted("/v/notes/search?q=term&page=1");

    await userEvent.click(await screen.findByRole("button", { name: /Terms\.md/ }));

    expect(await screen.findByTestId("note-view")).toBeInTheDocument();
    expect(currentLocation()).toBe("/v/notes/note/Terms.md");
  });

  it("opens a markdown file link as a file URL and supports back/forward", async () => {
    installRoutingFetch();
    renderRouted("/v/notes/note/Inbox.md");

    const link = await screen.findByRole("link", { name: "Report" });
    expect(link).toHaveAttribute("href", "#");
    await userEvent.click(link);

    expect(await screen.findByTestId("file-view")).toBeInTheDocument();
    expect(currentLocation()).toBe("/v/notes/file/assets/report.pdf");

    await userEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(await screen.findByTestId("note-view")).toBeInTheDocument();
    expect(currentLocation()).toBe("/v/notes/note/Inbox.md");

    await userEvent.click(screen.getByRole("button", { name: "Go forward" }));
    expect(await screen.findByTestId("file-view")).toBeInTheDocument();
    expect(currentLocation()).toBe("/v/notes/file/assets/report.pdf");
  });
});
