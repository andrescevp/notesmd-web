import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TreeEntry } from "../api/types";
import { FileView } from "../components/FileView";
import { errorResponse, installFetch } from "./fixtures";

const spreadsheetMock = vi.hoisted(() => vi.fn());

vi.mock("read-excel-file/universal", () => ({ default: spreadsheetMock }));

beforeEach(() => {
  spreadsheetMock.mockReset();
});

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

function fileResponse(body: BodyInit, contentType = "application/octet-stream"): Response {
  return new Response(body, { status: 200, headers: { "Content-Type": contentType } });
}

describe("spreadsheet preview", () => {
  it("renders CSV rows with the shared table viewer", async () => {
    installFetch(({ url }) => {
      if (url.pathname === "/api/vaults/notes/file") {
        return fileResponse("name,count\nalpha,2", "text/csv");
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderFile(fileEntry("exports/data.csv"));

    expect(await screen.findByRole("cell", { name: "alpha" })).toBeInTheDocument();
    expect(screen.getByTestId("spreadsheet-preview")).toBeInTheDocument();
    expect(screen.getByTestId("data-table")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Sheet" })).toBeNull();
  });

  it("parses TSV rows with tab delimiters", async () => {
    installFetch(({ url }) => {
      if (url.pathname === "/api/vaults/notes/file") {
        return fileResponse("name\tcount\nalpha\t2", "text/tab-separated-values");
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderFile(fileEntry("exports/data.tsv"));

    expect(await screen.findByRole("cell", { name: "alpha" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "2" })).toBeInTheDocument();
    expect(screen.getByTestId("spreadsheet-preview")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Sheet" })).toBeNull();
  });

  it("renders a single-sheet XLSX with the same viewer and no selector", async () => {
    spreadsheetMock.mockResolvedValue([
      {
        sheet: "Sheet1",
        data: [
          ["name", "count"],
          ["alpha", 2],
        ],
      },
    ]);
    installFetch(({ url }) => {
      if (url.pathname === "/api/vaults/notes/file") {
        return fileResponse(new Uint8Array([1, 2, 3]));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderFile(fileEntry("reports/budget.xlsx"));

    expect(await screen.findByRole("cell", { name: "alpha" })).toBeInTheDocument();
    expect(screen.getByTestId("spreadsheet-preview")).toBeInTheDocument();
    expect(screen.getByTestId("data-table")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Sheet" })).toBeNull();
  });

  it("shows the sheet selector when the workbook has several sheets", async () => {
    spreadsheetMock.mockResolvedValue([
      { sheet: "Sheet1", data: [["name"], ["alpha"]] },
      { sheet: "Sheet2", data: [["name"], ["beta"]] },
    ]);
    installFetch(({ url }) => {
      if (url.pathname === "/api/vaults/notes/file") {
        return fileResponse(new Uint8Array([1, 2, 3]));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderFile(fileEntry("reports/budget.xlsx"));

    expect(await screen.findByRole("cell", { name: "alpha" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Sheet" })).toBeInTheDocument();
  });
});
