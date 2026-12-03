import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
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

describe("browsing", () => {
  it("lists vaults and navigates folders lazily", async () => {
    const calls = installFetch(({ url }) => {
      if (url.pathname === "/api/health") {
        return jsonResponse(HEALTH_WRITABLE);
      }
      if (url.pathname === "/api/vaults") {
        return jsonResponse(VAULTS);
      }
      if (url.pathname === "/api/vaults/notes/tree") {
        const path = url.searchParams.get("path") ?? "";
        if (path === "") {
          return jsonResponse(treeResponse(ROOT_ENTRIES));
        }
        if (path === "Projects") {
          return jsonResponse(
            treeResponse([{ name: "Plan.md", path: "Projects/Plan.md", type: "note" }], "Projects"),
          );
        }
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();

    expect(await screen.findByRole("button", { name: "Projects" })).toBeInTheDocument();
    const select = screen.getByLabelText("Vault");
    expect(select).toHaveValue("notes");
    expect(within(select).getByRole("option", { name: "work" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Projects" }));

    expect(await screen.findByRole("button", { name: "Plan.md" })).toBeInTheDocument();
    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(breadcrumb).getByRole("button", { name: "Projects" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const treeCalls = calls.filter((call) => call.url.pathname.endsWith("/tree"));
    expect(treeCalls.at(-1)?.url.searchParams.get("path")).toBe("Projects");
  });

  it("falls back to the first vault when the API default is empty", async () => {
    const calls = installFetch(({ url }) => {
      if (url.pathname === "/api/health") {
        return jsonResponse(HEALTH_WRITABLE);
      }
      if (url.pathname === "/api/vaults") {
        return jsonResponse({ ...VAULTS, default: "" });
      }
      if (url.pathname === "/api/vaults/notes/tree") {
        return jsonResponse(treeResponse(ROOT_ENTRIES));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();

    expect(await screen.findByRole("button", { name: "Projects" })).toBeInTheDocument();
    expect(screen.getByLabelText("Vault")).toHaveValue("notes");
    expect(calls.some((call) => call.url.pathname.endsWith("/tree"))).toBe(true);
  });

  it("opens a note and renders markdown without raw HTML", async () => {
    const content = [
      "# Inbox",
      "",
      "Some **bold** text and a [link](https://example.com).",
      "",
      "| Key | Value |",
      "| --- | --- |",
      "| alpha | beta |",
      "",
      "<script>window.__xss = true</script>",
    ].join("\n");

    installFetch(({ url }) => {
      if (url.pathname === "/api/health") {
        return jsonResponse(HEALTH_WRITABLE);
      }
      if (url.pathname === "/api/vaults") {
        return jsonResponse(VAULTS);
      }
      if (url.pathname === "/api/vaults/notes/tree") {
        return jsonResponse(treeResponse(ROOT_ENTRIES));
      }
      if (url.pathname === "/api/vaults/notes/note") {
        expect(url.searchParams.get("path")).toBe("Inbox.md");
        return jsonResponse(noteResponse("Inbox.md", content));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();

    await userEvent.click(await screen.findByRole("button", { name: "Inbox.md" }));

    expect(await screen.findByRole("heading", { level: 2, name: "Inbox.md" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 1, name: "Inbox" })).toBeInTheDocument();
    expect(screen.getByText("bold").tagName).toBe("STRONG");
    expect(screen.getByRole("cell", { name: "beta" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "link" })).toHaveAttribute(
      "href",
      "https://example.com",
    );
    expect(document.querySelector("article script")).toBeNull();
  });

  it("renders frontmatter as a styled properties panel", async () => {
    const content = "---\ntitle: Inbox\ntags: [inbox, demo]\n---\n\n# Body";

    installFetch(({ url }) => {
      if (url.pathname === "/api/health") {
        return jsonResponse(HEALTH_WRITABLE);
      }
      if (url.pathname === "/api/vaults") {
        return jsonResponse(VAULTS);
      }
      if (url.pathname === "/api/vaults/notes/tree") {
        return jsonResponse(treeResponse(ROOT_ENTRIES));
      }
      if (url.pathname === "/api/vaults/notes/note") {
        return jsonResponse(noteResponse("Inbox.md", content));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();

    await userEvent.click(await screen.findByRole("button", { name: "Inbox.md" }));

    const panel = await screen.findByTestId("frontmatter");
    expect(within(panel).getByText("title")).toBeInTheDocument();
    expect(within(panel).getByText("Inbox")).toBeInTheDocument();
    expect(within(panel).getByText("inbox")).toBeInTheDocument();
    expect(within(panel).getByText("demo")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Body" })).toBeInTheDocument();
    expect(screen.queryByText("---")).not.toBeInTheDocument();
  });

  it("searches the vault, pages the results and opens a match", async () => {
    const calls = installFetch(({ url }) => {
      if (url.pathname === "/api/health") {
        return jsonResponse(HEALTH_WRITABLE);
      }
      if (url.pathname === "/api/vaults") {
        return jsonResponse(VAULTS);
      }
      if (url.pathname === "/api/vaults/notes/tree") {
        return jsonResponse(treeResponse(ROOT_ENTRIES));
      }
      if (url.pathname === "/api/vaults/notes/search") {
        const page = Number(url.searchParams.get("page") ?? "1");
        if (page === 1) {
          return jsonResponse({
            vault: "notes",
            query: "term",
            page: 1,
            pageSize: 25,
            total: 30,
            hasMore: true,
            results: [
              {
                file: "Terms.md",
                line: 4,
                content: "the term here",
                matchType: "content",
              },
            ],
          });
        }
        return jsonResponse({
          vault: "notes",
          query: "term",
          page: 2,
          pageSize: 25,
          total: 30,
          hasMore: false,
          results: [
            {
              file: "Projects/Plan.md",
              line: 9,
              content: "second page term",
              matchType: "content",
            },
          ],
        });
      }
      if (url.pathname === "/api/vaults/notes/note") {
        return jsonResponse(noteResponse("Projects/Plan.md", "# Plan"));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();

    const input = await screen.findByLabelText("Search notes");
    await userEvent.type(input, "term");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(await screen.findByRole("heading", { name: /results for/i })).toBeInTheDocument();
    const firstSnippet = await screen.findByTestId("search-snippet");
    expect(firstSnippet).toHaveTextContent("the term here");
    expect(within(firstSnippet).getByText("term").tagName).toBe("MARK");
    const firstFile = screen.getByTestId("search-file");
    expect(firstFile).toHaveTextContent("Terms.md");
    expect(within(firstFile).getByText("Term").tagName).toBe("MARK");
    expect(screen.getByText("30 matches")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByTestId("search-snippet")).toHaveTextContent("second page term");

    const searchCalls = calls.filter((call) => call.url.pathname.endsWith("/search"));
    expect(searchCalls.map((call) => call.url.searchParams.get("page"))).toEqual(["1", "2"]);
    expect(searchCalls[0]?.url.searchParams.get("q")).toBe("term");
    expect(searchCalls[0]?.url.searchParams.get("pageSize")).toBe("25");

    await userEvent.click(screen.getByRole("button", { name: /Projects\/Plan\.md/ }));

    expect(await screen.findByRole("heading", { level: 2, name: "Plan.md" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 1, name: "Plan" })).toBeInTheDocument();
  });
});
