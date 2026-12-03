import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { AppShell, createQueryClient } from "../App";
import type {
  HealthResponse,
  NoteResponse,
  TreeEntry,
  TreeResponse,
  VaultsResponse,
} from "../api/types";

export const HEALTH_READ_ONLY: HealthResponse = {
  status: "ok",
  version: "0.1.0",
  writeEnabled: false,
  cli: { path: "notesmd-cli", version: "v0.3.9" },
};

export const HEALTH_WRITABLE: HealthResponse = {
  ...HEALTH_READ_ONLY,
  writeEnabled: true,
};

export const VAULTS: VaultsResponse = {
  vaults: [
    { name: "notes", path: "/home/varisnull/notes", isDefault: true },
    { name: "work", path: "/home/varisnull/work" },
  ],
  default: "notes",
};

export const ROOT_ENTRIES: TreeEntry[] = [
  { name: "Projects", path: "Projects", type: "dir" },
  {
    name: "Inbox.md",
    path: "Inbox.md",
    type: "note",
    size: 812,
    modified: "2026-12-02T18:00:00Z",
  },
];

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function errorResponse(status: number, code: string, message: string): Response {
  return jsonResponse({ error: { code, message } }, status);
}

export interface FetchCall {
  url: URL;
  method: string;
  init?: RequestInit;
}

export function installFetch(
  handler: (call: FetchCall) => Response | Promise<Response>,
): FetchCall[] {
  const calls: FetchCall[] = [];
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const call: FetchCall = {
      url: new URL(raw, "http://localhost"),
      method: init?.method ?? "GET",
      init,
    };
    calls.push(call);
    return handler(call);
  });
  vi.stubGlobal("fetch", mock);
  return calls;
}

export function treeResponse(entries: TreeEntry[], path = "", truncated = false): TreeResponse {
  return { vault: "notes", path, entries, truncated };
}

export function noteResponse(path: string, content: string): NoteResponse {
  const name = path.split("/").pop() ?? path;
  return {
    vault: "notes",
    path,
    name,
    content,
    size: content.length,
    modified: "2026-12-02T18:00:00Z",
  };
}

export function renderApp(initialEntries: string[] = ["/"]) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={initialEntries}>
        <AppShell />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
