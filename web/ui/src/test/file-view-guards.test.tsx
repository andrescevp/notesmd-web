import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TreeEntry } from "../api/types";
import { FileView } from "../components/FileView";
import { errorResponse, installFetch } from "./fixtures";

const mammothMock = vi.hoisted(() => ({ convertToHtml: vi.fn() }));
const sanitizeMock = vi.hoisted(() => vi.fn());
const spreadsheetMock = vi.hoisted(() => vi.fn());

vi.mock("mammoth", () => ({ default: mammothMock }));
vi.mock("dompurify", () => ({ default: { sanitize: sanitizeMock } }));
vi.mock("read-excel-file/universal", () => ({ default: spreadsheetMock }));

beforeEach(() => {
  mammothMock.convertToHtml.mockReset();
  sanitizeMock.mockReset();
  spreadsheetMock.mockReset();
});

function fileEntry(path: string, overrides: Partial<TreeEntry> = {}): TreeEntry {
  return {
    name: path.split("/").pop() ?? path,
    path,
    type: "file",
    size: 2048,
    modified: "2026-12-02T18:00:00Z",
    ...overrides,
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

function headResponse(size: number, modified?: string): Response {
  return new Response(null, {
    status: 200,
    headers: {
      "Content-Length": String(size),
      ...(modified ? { "Last-Modified": modified } : {}),
    },
  });
}

describe("file view guards", () => {
  it("falls back to download for text and JSON files above 50 MiB", () => {
    const calls = installFetch(() => errorResponse(404, "not_found", "unexpected request"));

    for (const path of ["logs/huge.log", "notes/huge.json"]) {
      const view = renderFile(fileEntry(path, { size: 60 * 1024 * 1024 }));
      expect(screen.getByText(/limited to 50 MiB/i)).toBeInTheDocument();
      view.unmount();
    }

    expect(calls).toHaveLength(0);
  });

  it("enforces the size cap for linked office files resolved via HEAD", async () => {
    const calls = installFetch(({ method }) => {
      if (method === "HEAD") {
        return headResponse(60 * 1024 * 1024);
      }
      return fileResponse(new Uint8Array([1, 2, 3]));
    });

    renderFile(fileEntry("reports/linked.docx", { size: undefined, modified: undefined }));

    expect(await screen.findByText(/limited to 50 MiB/i)).toBeInTheDocument();
    expect(mammothMock.convertToHtml).not.toHaveBeenCalled();
    expect(calls.every((call) => call.method === "HEAD")).toBe(true);
  });

  it("fills the header from HEAD for linked files", async () => {
    installFetch(({ method }) => {
      if (method === "HEAD") {
        return headResponse(4096, "Wed, 02 Dec 2026 18:00:00 GMT");
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderFile(fileEntry("assets/linked.png", { size: undefined, modified: undefined }));

    expect(await screen.findByText("4.0 KB")).toBeInTheDocument();
    expect(screen.getByTestId("file-view")).toHaveTextContent(/Modified/);
  });

  it("falls back to download when HEAD fails and retries metadata", async () => {
    let headCalls = 0;
    installFetch(({ method }) => {
      if (method === "HEAD") {
        headCalls += 1;
        return errorResponse(500, "io_error", "stat failed");
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderFile(fileEntry("reports/linked.docx", { size: undefined, modified: undefined }));

    expect(await screen.findByText("No inline preview for this file")).toBeInTheDocument();
    expect(screen.getByText(/could not be checked/i)).toBeInTheDocument();
    expect(mammothMock.convertToHtml).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(headCalls).toBe(2));
  });

  it("shows download-only cards for legacy .doc and .xls files", () => {
    const doc = renderFile(fileEntry("reports/legacy.doc"));
    expect(screen.getByText(/Legacy Word documents/i)).toBeInTheDocument();
    expect(mammothMock.convertToHtml).not.toHaveBeenCalled();
    doc.unmount();

    const xls = renderFile(fileEntry("reports/legacy.xls"));
    expect(screen.getByText(/Legacy Excel workbooks/i)).toBeInTheDocument();
    expect(spreadsheetMock).not.toHaveBeenCalled();
    xls.unmount();
  });

  it("remounts converted previews when the path changes", async () => {
    mammothMock.convertToHtml.mockResolvedValue({ value: "<p>Alpha</p>", messages: [] });
    sanitizeMock.mockReturnValue("<p>Alpha</p>");
    installFetch(() => fileResponse(new Uint8Array([1, 2, 3])));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const tree = (path: string) => (
      <QueryClientProvider client={client}>
        <FileView vault="notes" entry={fileEntry(path)} />
      </QueryClientProvider>
    );

    const view = render(tree("reports/a.docx"));
    expect(await screen.findByText("Alpha")).toBeInTheDocument();
    const before = screen.getByTestId("document-preview");

    mammothMock.convertToHtml.mockReturnValue(new Promise<never>(() => {}));
    view.rerender(tree("reports/b.docx"));

    expect(screen.queryByText("Alpha")).toBeNull();
    expect(screen.getByTestId("document-preview")).not.toBe(before);
  });

  it("retries a failed document conversion", async () => {
    mammothMock.convertToHtml
      .mockRejectedValueOnce(new Error("bad docx"))
      .mockResolvedValueOnce({ value: "<p>Recovered</p>", messages: [] });
    sanitizeMock.mockReturnValue("<p>Recovered</p>");
    installFetch(() => fileResponse(new Uint8Array([1, 2, 3])));

    renderFile(fileEntry("reports/retry.docx"));

    expect(await screen.findByText("bad docx")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Recovered")).toBeInTheDocument();
    expect(mammothMock.convertToHtml).toHaveBeenCalledTimes(2);
  });
});
