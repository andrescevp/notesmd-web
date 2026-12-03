import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CodePreview } from "../components/previews/CodePreview";
import { installFetch } from "./fixtures";

const highlightMock = vi.hoisted(() => vi.fn());

vi.mock("../lib/code-highlight", () => ({ highlightCode: highlightMock }));

beforeEach(() => {
  highlightMock.mockReset();
});

function renderPreview(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const name = path.split("/").pop() ?? path;
  return render(
    <QueryClientProvider client={client}>
      <CodePreview
        vault="notes"
        path={path}
        name={name}
        url={`/api/vaults/notes/file?path=${encodeURIComponent(path)}`}
      />
    </QueryClientProvider>,
  );
}

function textResponse(body: string): Response {
  return new Response(body, { status: 200, headers: { "Content-Type": "text/plain" } });
}

describe("code preview highlighting lifecycle", () => {
  it("shows a loading state until the highlighter resolves", async () => {
    let resolveHighlight: (value: string | null) => void = () => {};
    highlightMock.mockReturnValue(
      new Promise<string | null>((resolve) => {
        resolveHighlight = resolve;
      }),
    );
    installFetch(() => textResponse('{"name":"alpha"}'));

    renderPreview("notes/data.json");

    const preview = await screen.findByTestId("text-preview");
    expect(screen.getByRole("status")).toHaveTextContent("Highlighting code");
    expect(preview.querySelector(".hljs-attr")).toBeNull();

    await act(async () => {
      resolveHighlight('<span class="hljs-attr">&quot;name&quot;</span>');
    });

    await waitFor(() => expect(preview.querySelector(".hljs-attr")).not.toBeNull());
    expect(screen.queryByText("Highlighting code")).toBeNull();
  });

  it("falls back to plain text when highlighting fails", async () => {
    highlightMock.mockRejectedValue(new Error("highlighter unavailable"));
    installFetch(() => textResponse("const answer = 42;"));

    renderPreview("src/answer.ts");

    const preview = await screen.findByTestId("text-preview");
    expect(preview).toHaveTextContent("const answer = 42;");

    await waitFor(() => expect(screen.queryByText("Highlighting code")).toBeNull());
    expect(preview.querySelector(".hljs-keyword")).toBeNull();
    expect(screen.getByTestId("code-language")).toHaveTextContent("TypeScript");
  });

  it("keeps the source visible when no highlighter is available", async () => {
    highlightMock.mockResolvedValue(null);
    installFetch(() => textResponse("SELECT 1;"));

    renderPreview("src/query.sql");

    const preview = await screen.findByTestId("text-preview");
    await waitFor(() => expect(screen.queryByText("Highlighting code")).toBeNull());
    expect(preview).toHaveTextContent("SELECT 1;");
  });
});
