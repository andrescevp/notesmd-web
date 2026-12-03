import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { useEffect, useRef, useState } from "react";
import { MemoryRouter, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { AppShell, createQueryClient } from "../App";
import type { TreeEntry } from "../api/types";
import {
  errorResponse,
  HEALTH_WRITABLE,
  installFetch,
  jsonResponse,
  noteResponse,
  treeResponse,
  VAULTS,
} from "./fixtures";

const TREES: Record<string, TreeEntry[]> = {
  "": [
    { name: "Projects", path: "Projects", type: "dir" },
    { name: "Inbox.md", path: "Inbox.md", type: "note" },
  ],
  Projects: [{ name: "Plan.md", path: "Projects/Plan.md", type: "note" }],
  assets: [{ name: "chart.png", path: "assets/chart.png", type: "file", size: 4096 }],
};

const NOTES: Record<string, string> = {
  "Inbox.md": "# Inbox\n\n[Report](assets/report.pdf)",
  "Projects/Plan.md": "# Plan",
  "Terms.md": "# Terms",
};

export const GRAPH = {
  vault: "notes",
  nodes: [
    {
      id: "Inbox.md",
      path: "Inbox.md",
      name: "Inbox.md",
      title: "Inbox",
      folder: "",
      tags: [],
      size: 10,
      modified: "2026-12-02T18:00:00Z",
    },
    {
      id: "Projects/Plan.md",
      path: "Projects/Plan.md",
      name: "Plan.md",
      title: "Plan",
      folder: "Projects",
      tags: [],
      size: 10,
      modified: "2026-12-02T18:00:00Z",
    },
  ],
  links: [],
  truncated: false,
};

function searchResponse(query: string, page: number) {
  return {
    vault: "notes",
    query,
    page,
    pageSize: 25,
    total: 30,
    hasMore: page < 2,
    results: [
      page === 1
        ? { file: "Terms.md", line: 4, content: "the term here", matchType: "content" }
        : { file: "Projects/Plan.md", line: 9, content: "second page term", matchType: "content" },
    ],
  };
}

/** Fake API for routing tests; no request leaves the test process. */
export function installRoutingFetch() {
  return installFetch(({ url, method }) => {
    const path = url.searchParams.get("path") ?? "";
    if (url.pathname === "/api/health") {
      return jsonResponse(HEALTH_WRITABLE);
    }
    if (url.pathname === "/api/vaults") {
      return jsonResponse(VAULTS);
    }
    if (/^\/api\/vaults\/[^/]+\/tree$/.test(url.pathname)) {
      if (url.pathname.startsWith("/api/vaults/work/")) {
        return jsonResponse(treeResponse([], ""));
      }
      return jsonResponse(treeResponse(TREES[path] ?? [], path));
    }
    if (url.pathname === "/api/vaults/notes/note" && method === "GET") {
      return jsonResponse(noteResponse(path, NOTES[path] ?? "# Note"));
    }
    if (url.pathname === "/api/vaults/notes/search") {
      return jsonResponse(
        searchResponse(url.searchParams.get("q") ?? "", Number(url.searchParams.get("page") ?? 1)),
      );
    }
    if (url.pathname === "/api/vaults/notes/graph") {
      return jsonResponse(GRAPH);
    }
    if (url.pathname === "/api/vaults/notes/file" && method === "HEAD") {
      return new Response(null, { status: 200, headers: { "Content-Length": "4096" } });
    }
    return errorResponse(404, "not_found", `unexpected ${method} ${url.pathname}`);
  });
}

function LocationProbe() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  // Count location changes after the first render: a redirect must replace the
  // initial entry exactly once, not repeat or push another dead entry.
  const previousKey = useRef(location.key);
  const [changes, setChanges] = useState(0);

  useEffect(() => {
    if (previousKey.current !== location.key) {
      previousKey.current = location.key;
      setChanges((value) => value + 1);
    }
  }, [location.key]);

  return (
    <div>
      <span data-testid="location">{`${location.pathname}${location.search}`}</span>
      <span data-testid="nav-type">{navigationType}</span>
      <span data-testid="nav-count">{changes}</span>
      <button type="button" onClick={() => navigate(-1)}>
        Go back
      </button>
      <button type="button" onClick={() => navigate(1)}>
        Go forward
      </button>
    </div>
  );
}

export function renderRouted(entry: string) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[entry]}>
        <AppShell />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

export function currentLocation(): string | null {
  return screen.getByTestId("location").textContent;
}

export function currentNavigationType(): string | null {
  return screen.getByTestId("nav-type").textContent;
}

export function navigationCount(): string | null {
  return screen.getByTestId("nav-count").textContent;
}
