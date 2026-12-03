import { describe, expect, it } from "vitest";

import { fileKindFromPath, MAX_CONVERT_BYTES } from "./file-kind";

describe("fileKindFromPath", () => {
  it("maps image, video and audio extensions", () => {
    expect(fileKindFromPath("assets/chart.PNG")).toBe("image");
    expect(fileKindFromPath("clips/demo.webm")).toBe("video");
    expect(fileKindFromPath("audio/song.flac")).toBe("audio");
  });

  it("maps office documents and separates legacy binary formats", () => {
    expect(fileKindFromPath("reports/summary.docx")).toBe("document");
    expect(fileKindFromPath("reports/budget.xlsx")).toBe("spreadsheet");
    expect(fileKindFromPath("reports/legacy.doc")).toBe("document-legacy");
    expect(fileKindFromPath("reports/legacy.xls")).toBe("spreadsheet-legacy");
  });

  it("maps pdf, html and spreadsheet files", () => {
    expect(fileKindFromPath("docs/contract.pdf")).toBe("pdf");
    expect(fileKindFromPath("exports/page.html")).toBe("html");
    expect(fileKindFromPath("exports/page.htm")).toBe("html");
    expect(fileKindFromPath("exports/data.csv")).toBe("csv");
    expect(fileKindFromPath("exports/data.tsv")).toBe("csv");
  });

  it("routes text, data and source files to the code preview", () => {
    expect(fileKindFromPath("logs/app.log")).toBe("code");
    expect(fileKindFromPath("config/settings.yaml")).toBe("code");
    expect(fileKindFromPath("config/settings.toml")).toBe("code");
    expect(fileKindFromPath("notes/data.json")).toBe("code");
    expect(fileKindFromPath("src/app.ts")).toBe("code");
    expect(fileKindFromPath("src/main.go")).toBe("code");
    expect(fileKindFromPath("Dockerfile")).toBe("code");
  });

  it("falls back to other for unsupported and extensionless files", () => {
    expect(fileKindFromPath("bin/tool.bin")).toBe("other");
    expect(fileKindFromPath("Projects/Archive")).toBe("other");
    expect(fileKindFromPath("Note.md")).toBe("other");
  });

  it("guards client-side conversion at 50 MiB", () => {
    expect(MAX_CONVERT_BYTES).toBe(50 * 1024 * 1024);
  });
});
