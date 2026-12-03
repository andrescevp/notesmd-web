import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { queryKeys, useUpdateNote } from "../api/hooks";
import { NOTE_EDIT_LIMIT_BYTES, NoteEditor } from "../components/NoteEditor";
import {
  errorResponse,
  HEALTH_READ_ONLY,
  HEALTH_WRITABLE,
  installFetch,
  jsonResponse,
  noteResponse,
  ROOT_ENTRIES,
  renderApp,
  treeResponse,
  VAULTS,
} from "./fixtures";

vi.mock("@uiw/react-md-editor", () => ({
  default: ({ value, onChange }: { value?: string; onChange?: (value?: string) => void }) => (
    <textarea
      data-testid="md-editor"
      aria-label="Markdown editor"
      value={value ?? ""}
      onChange={(event) => onChange?.(event.target.value)}
    />
  ),
}));

function editorClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderEditor(
  content: string,
  handlers: { onSaved?: (path: string) => void; onCancel?: () => void } = {},
) {
  const client = editorClient();
  render(
    <QueryClientProvider client={client}>
      <NoteEditor
        vault="notes"
        path="Inbox.md"
        initialContent={content}
        onCancel={handlers.onCancel ?? vi.fn()}
        onSaved={handlers.onSaved ?? vi.fn()}
      />
    </QueryClientProvider>,
  );
  return client;
}

describe("note editor", () => {
  it("saves the full raw content with the write headers", async () => {
    const content = "---\ntitle: X\n---\n\n# Body";
    const calls = installFetch(({ url, method, init }) => {
      if (url.pathname === "/api/vaults/notes/note" && method === "PUT") {
        expect(init?.body).toBe(JSON.stringify({ path: "Inbox.md", content }));
        expect(init?.headers).toMatchObject({
          "Content-Type": "application/json",
          "X-NotesMD-Web": "1",
        });
        return jsonResponse({ ok: true, vault: "notes", path: "Inbox.md" });
      }
      return errorResponse(404, "not_found", "unexpected request");
    });
    const onSaved = vi.fn();

    renderEditor(content, { onSaved });

    expect(screen.getByTestId("md-editor")).toHaveValue(content);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith("Inbox.md"));
    expect(calls.some((call) => call.method === "PUT")).toBe(true);
  });

  it("blocks content above the 2 MiB edit cap without calling the API", async () => {
    const calls = installFetch(() => errorResponse(404, "not_found", "unexpected request"));

    renderEditor("a".repeat(NOTE_EDIT_LIMIT_BYTES + 1));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/limit is 2 MiB/i);
    expect(calls).toHaveLength(0);
  });

  it("keeps the draft and shows an inline error when the API fails", async () => {
    installFetch(({ method }) => {
      if (method === "PUT") {
        return errorResponse(500, "io_error", "disk full");
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderEditor("# Before");
    const textarea = screen.getByTestId("md-editor");
    await userEvent.clear(textarea);
    await userEvent.type(textarea, "# Draft");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("disk full");
    expect(textarea).toHaveValue("# Draft");
  });

  it("invalidates the note, tree and graph queries after saving", async () => {
    const client = editorClient();
    client.setQueryData(queryKeys.note("notes", "Inbox.md"), { path: "Inbox.md" });
    client.setQueryData(["tree", "notes", ""], { path: "" });
    client.setQueryData(queryKeys.graph("notes"), { nodes: [] });
    installFetch(({ method }) => {
      if (method === "PUT") {
        return jsonResponse({ ok: true, vault: "notes", path: "Inbox.md" });
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useUpdateNote("notes"), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ path: "Inbox.md", content: "# Edited" });
    });

    expect(client.getQueryState(queryKeys.note("notes", "Inbox.md"))?.isInvalidated).toBe(true);
    expect(client.getQueryState(["tree", "notes", ""])?.isInvalidated).toBe(true);
    expect(client.getQueryState(queryKeys.graph("notes"))?.isInvalidated).toBe(true);
  });

  it("exposes Edit on writable notes and hides it in read-only mode", async () => {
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
        return jsonResponse(noteResponse("Inbox.md", "# Inbox"));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: "Inbox.md" }));
    await userEvent.click(await screen.findByRole("button", { name: "Edit note" }));

    expect(await screen.findByTestId("md-editor")).toHaveValue("# Inbox");
  });

  it("follows the document colour mode", async () => {
    renderEditor("# Inbox");
    const wrapper = document.querySelector("[data-color-mode]");
    expect(wrapper).toHaveAttribute("data-color-mode", "light");

    document.documentElement.classList.add("dark");

    await waitFor(() => expect(wrapper).toHaveAttribute("data-color-mode", "dark"));
  });

  it("does not offer Edit when writes are disabled", async () => {
    installFetch(({ url }) => {
      if (url.pathname === "/api/health") {
        return jsonResponse(HEALTH_READ_ONLY);
      }
      if (url.pathname === "/api/vaults") {
        return jsonResponse(VAULTS);
      }
      if (url.pathname === "/api/vaults/notes/tree") {
        return jsonResponse(treeResponse(ROOT_ENTRIES));
      }
      if (url.pathname === "/api/vaults/notes/note") {
        return jsonResponse(noteResponse("Inbox.md", "# Inbox"));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: "Inbox.md" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Inbox" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit note" })).toBeNull();
  });
});
