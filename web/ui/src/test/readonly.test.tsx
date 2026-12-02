import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "../App";
import { CreateNoteDialog } from "../components/CreateNoteDialog";
import {
  errorResponse,
  HEALTH_READ_ONLY,
  installFetch,
  jsonResponse,
  ROOT_ENTRIES,
  renderApp,
  treeResponse,
  VAULTS,
} from "./fixtures";

describe("read-only mode", () => {
  it("explains that writes are disabled and disables the write actions", async () => {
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
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();

    expect(await screen.findByRole("button", { name: "Inbox.md" })).toBeInTheDocument();
    expect(screen.getByText("Read-only")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /new note/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /daily note/i })).toBeDisabled();
    expect(screen.getByText(/writes are disabled on the server/i)).toBeInTheDocument();
  });

  it("shows the API error for a failed folder load and retries", async () => {
    let attempts = 0;
    installFetch(({ url }) => {
      if (url.pathname === "/api/health") {
        return jsonResponse(HEALTH_READ_ONLY);
      }
      if (url.pathname === "/api/vaults") {
        return jsonResponse(VAULTS);
      }
      if (url.pathname === "/api/vaults/notes/tree") {
        attempts += 1;
        if (attempts === 1) {
          return errorResponse(500, "io_error", "cannot read directory");
        }
        return jsonResponse(treeResponse(ROOT_ENTRIES));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();

    expect(await screen.findByText("cannot read directory")).toBeInTheDocument();
    expect(screen.getByText("io_error")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("button", { name: "Projects" })).toBeInTheDocument();
    await waitFor(() => expect(attempts).toBe(2));
  });

  it("disables the create dialog controls when writes are off", () => {
    render(
      <QueryClientProvider client={createQueryClient()}>
        <CreateNoteDialog
          vault="notes"
          writeEnabled={false}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByRole("dialog", { name: "New note" })).toBeInTheDocument();
    expect(screen.getByLabelText("Note name")).toBeDisabled();
    expect(screen.getByLabelText("Content")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Create note" })).toBeDisabled();
    expect(screen.getByText(/writes are disabled/i)).toBeInTheDocument();
  });
});
