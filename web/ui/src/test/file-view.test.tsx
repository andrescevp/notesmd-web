import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TreeEntry } from "../api/types";
import { FileView } from "../components/FileView";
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

describe("file view", () => {
  it("renders images and the header metadata with a download link", () => {
    renderFile(fileEntry("assets/chart.png", { size: 4096 }));

    const image = screen.getByRole("img", { name: "chart.png" });
    expect(image).toHaveAttribute("src", "/api/vaults/notes/file?path=assets%2Fchart.png");
    expect(screen.getByTestId("file-view")).toHaveTextContent("assets/chart.png");
    expect(screen.getByTestId("file-view")).toHaveTextContent("4.0 KB");
    const download = screen.getByTestId("file-download");
    expect(download).toHaveAttribute("href", "/api/vaults/notes/file?path=assets%2Fchart.png");
    expect(download).toHaveAttribute("download", "chart.png");
  });

  it("embeds PDFs and sandboxes HTML without scripts", () => {
    const pdf = renderFile(fileEntry("docs/report.pdf"));
    expect(screen.getByTitle("report.pdf")).toHaveAttribute(
      "src",
      "/api/vaults/notes/file?path=docs%2Freport.pdf",
    );
    expect(screen.getByTitle("report.pdf")).not.toHaveAttribute("sandbox");
    pdf.unmount();

    renderFile(fileEntry("exports/page.html"));
    const frame = screen.getByTitle("page.html");
    expect(frame).toHaveAttribute("sandbox", "");
    expect(frame.getAttribute("src")).toContain("/api/vaults/notes/file?path=exports%2Fpage.html");
  });

  it("pretty-prints JSON text files", async () => {
    installFetch(({ url }) => {
      if (url.pathname === "/api/vaults/notes/file") {
        expect(url.searchParams.get("path")).toBe("notes/data.json");
        return fileResponse('{"name":"alpha","count":2}', "application/json");
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderFile(fileEntry("notes/data.json"));

    const preview = await screen.findByTestId("text-preview");
    expect(preview).toHaveTextContent('"name": "alpha"');
    expect(preview).toHaveTextContent('"count": 2');
  });

  it("converts DOCX with mammoth and sanitizes its HTML", async () => {
    mammothMock.convertToHtml.mockResolvedValue({
      value: "<p>Hello</p><script>window.__xss = true</script>",
      messages: [],
    });
    sanitizeMock.mockReturnValue("<p>Hello</p>");
    installFetch(({ url }) => {
      if (url.pathname === "/api/vaults/notes/file") {
        return fileResponse(new Uint8Array([1, 2, 3]));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderFile(fileEntry("reports/summary.docx"));

    expect(await screen.findByText("Hello")).toBeInTheDocument();
    expect(mammothMock.convertToHtml).toHaveBeenCalledWith({
      arrayBuffer: expect.any(ArrayBuffer),
    });
    expect(sanitizeMock).toHaveBeenCalledWith(expect.stringContaining("<script>"), {
      USE_PROFILES: { html: true },
    });
    expect(document.querySelector("script")).toBeNull();
  });

  it("renders XLSX sheets as tables with a sheet selector", async () => {
    spreadsheetMock.mockResolvedValue([
      {
        sheet: "Sheet1",
        data: [
          ["name", "count"],
          ["alpha", 2],
        ],
      },
      { sheet: "Sheet2", data: [["other"]] },
    ]);
    installFetch(({ url }) => {
      if (url.pathname === "/api/vaults/notes/file") {
        return fileResponse(new Uint8Array([1, 2, 3]));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderFile(fileEntry("reports/budget.xlsx"));

    expect(await screen.findByRole("cell", { name: "alpha" })).toBeInTheDocument();
    expect(spreadsheetMock).toHaveBeenCalledWith(expect.any(ArrayBuffer));
    const select = screen.getByRole("combobox", { name: "Sheet" });
    expect(
      within(select)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Sheet1", "Sheet2"]);

    await userEvent.selectOptions(select, "1");
    expect(screen.getByRole("cell", { name: "other" })).toBeInTheDocument();
  });

  it("parses CSV files into tables", async () => {
    installFetch(({ url }) => {
      if (url.pathname === "/api/vaults/notes/file") {
        return fileResponse("name,count\nalpha,2", "text/csv");
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderFile(fileEntry("exports/data.csv"));

    expect(await screen.findByRole("cell", { name: "alpha" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "2" })).toBeInTheDocument();
  });

  it("falls back to download for conversions above 50 MiB", async () => {
    renderFile(fileEntry("reports/huge.docx", { size: 60 * 1024 * 1024 }));

    expect(screen.getByText(/limited to 50 MiB/i)).toBeInTheDocument();
    expect(mammothMock.convertToHtml).not.toHaveBeenCalled();
    expect(screen.getByTestId("file-download")).toBeInTheDocument();
  });

  it("offers download and open actions for unsupported files", () => {
    renderFile(fileEntry("bin/tool.dat"));

    expect(screen.getByText("No inline preview for this file")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open file" })).toHaveAttribute(
      "href",
      "/api/vaults/notes/file?path=bin%2Ftool.dat",
    );
  });

  it("opens a file entry from the tree and keeps its active highlight", async () => {
    const entries: TreeEntry[] = [...ROOT_ENTRIES, fileEntry("report.pdf")];
    installFetch(({ url }) => {
      if (url.pathname === "/api/health") {
        return jsonResponse(HEALTH_WRITABLE);
      }
      if (url.pathname === "/api/vaults") {
        return jsonResponse(VAULTS);
      }
      if (url.pathname === "/api/vaults/notes/tree") {
        return jsonResponse(treeResponse(entries));
      }
      if (url.pathname === "/api/vaults/notes/note") {
        return jsonResponse(noteResponse("Inbox.md", "# Inbox"));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();
    const fileButton = await screen.findByRole("button", { name: "report.pdf" });
    await userEvent.click(fileButton);

    expect(await screen.findByTestId("file-view")).toBeInTheDocument();
    expect(within(screen.getByTestId("file-preview")).getByTitle("report.pdf")).toBeInTheDocument();
    expect(fileButton).toHaveAttribute("aria-current", "page");

    await userEvent.click(screen.getByRole("button", { name: "Inbox.md" }));

    expect(await screen.findByTestId("note-view")).toBeInTheDocument();
    expect(screen.queryByTestId("file-view")).toBeNull();
    expect(fileButton).not.toHaveAttribute("aria-current");
  });

  it("opens a relative non-markdown link in the file viewer", async () => {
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
        return jsonResponse(noteResponse("Inbox.md", "[Report](assets/report.pdf)"));
      }
      return errorResponse(404, "not_found", "unexpected request");
    });

    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: "Inbox.md" }));
    const link = await screen.findByRole("link", { name: "Report" });
    expect(link).toHaveAttribute("href", "#");

    await userEvent.click(link);

    expect(await screen.findByTestId("file-view")).toBeInTheDocument();
    expect(within(screen.getByTestId("file-preview")).getByTitle("report.pdf")).toHaveAttribute(
      "src",
      "/api/vaults/notes/file?path=assets%2Freport.pdf",
    );
    await waitFor(() => expect(screen.queryByTestId("note-view")).toBeNull());
  });
});
