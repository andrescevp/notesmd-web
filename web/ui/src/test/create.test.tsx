import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { TreeEntry } from "../api/types";
import {
  errorResponse,
  HEALTH_WRITABLE,
  installFetch,
  jsonResponse,
  ROOT_ENTRIES,
  renderApp,
  treeResponse,
  VAULTS,
} from "./fixtures";

describe("create note", () => {
  it("posts the note, refetches the tree and reports success", async () => {
    let created = false;
    const calls = installFetch(({ url, method }) => {
      if (url.pathname === "/api/health") {
        return jsonResponse(HEALTH_WRITABLE);
      }
      if (url.pathname === "/api/vaults") {
        return jsonResponse(VAULTS);
      }
      if (url.pathname === "/api/vaults/notes/tree") {
        const extra: TreeEntry = {
          name: "Ideas.md",
          path: "Ideas.md",
          type: "note",
        };
        return jsonResponse(treeResponse(created ? [...ROOT_ENTRIES, extra] : ROOT_ENTRIES));
      }
      if (url.pathname === "/api/vaults/notes/notes" && method === "POST") {
        created = true;
        return jsonResponse({ ok: true, vault: "notes", name: "Ideas" }, 201);
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();

    await userEvent.click(await screen.findByRole("button", { name: /new note/i }));
    const dialog = await screen.findByRole("dialog", { name: "New note" });
    const contentField = within(dialog).getByLabelText("Content");
    expect(contentField).toHaveAttribute("maxLength", "98304");
    expect(within(dialog).getByText(/up to 96 KiB/i)).toBeInTheDocument();

    await userEvent.type(within(dialog).getByLabelText("Note name"), "Ideas");
    await userEvent.type(contentField, "# Ideas");
    await userEvent.selectOptions(
      within(dialog).getByLabelText("If the note already exists"),
      "append",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Create note" }));

    await waitFor(() => expect(created).toBe(true));
    expect(await screen.findByRole("button", { name: "Ideas.md" })).toBeInTheDocument();
    expect(await screen.findByText(/Created “Ideas”/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const post = calls.find(
      (call) => call.method === "POST" && call.url.pathname.endsWith("/notes"),
    );
    expect(post).toBeDefined();
    const headers = new Headers(post?.init?.headers);
    expect(headers.get("X-NotesMD-Web")).toBe("1");
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(post?.init?.body))).toEqual({
      name: "Ideas",
      content: "# Ideas",
      mode: "append",
    });
  });
});
