import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { TreeEntry } from "../api/types";
import { FileView } from "../components/FileView";
import { errorResponse, installFetch } from "./fixtures";

function fileEntry(path: string): TreeEntry {
  return {
    name: path.split("/").pop() ?? path,
    path,
    type: "file",
    size: 2048,
    modified: "2026-12-02T18:00:00Z",
  };
}

function renderFile(entry: TreeEntry) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FileView vault="notes" entry={entry} />
    </QueryClientProvider>,
  );
}

function fileResponse(body: string, contentType: string): Response {
  return new Response(body, { status: 200, headers: { "Content-Type": contentType } });
}

describe("HTML preview", () => {
  it("keeps the sandboxed render and toggles to highlighted source", async () => {
    const calls = installFetch(({ url }) => {
      if (url.pathname === "/api/vaults/notes/file") {
        return fileResponse("<h1>Hello</h1>", "text/html");
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderFile(fileEntry("exports/page.html"));

    expect(screen.getByTestId("html-preview")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Source" })).toHaveAttribute("aria-selected", "false");
    const frame = screen.getByTitle("page.html");
    expect(frame).toHaveAttribute("sandbox", "");
    expect(frame.getAttribute("src")).toContain("/api/vaults/notes/file?path=exports%2Fpage.html");
    expect(calls).toHaveLength(0);

    await userEvent.click(screen.getByRole("tab", { name: "Source" }));

    const source = await screen.findByTestId("text-preview");
    expect(screen.getByTestId("code-language")).toHaveTextContent("HTML");
    expect(source).toHaveTextContent("<h1>Hello</h1>");
    expect(screen.queryByTitle("page.html")).toBeNull();
    expect(screen.getByRole("tab", { name: "Source" })).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(source.querySelector(".hljs-tag")).not.toBeNull());

    await userEvent.click(screen.getByRole("tab", { name: "Preview" }));

    expect(screen.getByTitle("page.html")).toHaveAttribute("sandbox", "");
    expect(screen.queryByTestId("text-preview")).toBeNull();
  });
});
