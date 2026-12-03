import { describe, expect, it } from "vitest";

import {
  basename,
  dirname,
  fileExtension,
  hasFileExtension,
  isAbsoluteUrl,
  isExternalHttpUrl,
  joinVaultPath,
  resolveRelativePath,
} from "./paths";

describe("dirname", () => {
  it("returns the folder of a nested path", () => {
    expect(dirname("Projects/Sub/Note.md")).toBe("Projects/Sub");
  });

  it("returns an empty folder for a root path", () => {
    expect(dirname("Inbox.md")).toBe("");
  });
});

describe("basename", () => {
  it("returns the last segment of a nested path", () => {
    expect(basename("Projects/Sub/Note.md")).toBe("Note.md");
    expect(basename("Inbox.md")).toBe("Inbox.md");
  });

  it("ignores a trailing slash", () => {
    expect(basename("Projects/Sub/")).toBe("Sub");
  });
});

describe("joinVaultPath", () => {
  it("joins and normalises segments", () => {
    expect(joinVaultPath("Projects", "./Images/../Images/chart.png")).toBe(
      "Projects/Images/chart.png",
    );
  });

  it("resolves parent segments against the base folder", () => {
    expect(joinVaultPath("Projects/Sub", "../Other.md")).toBe("Projects/Other.md");
  });

  it("rejects a target that escapes the vault root", () => {
    expect(joinVaultPath("Projects", "../../secret.md")).toBeNull();
  });

  it("treats a leading slash as a vault-absolute path", () => {
    expect(joinVaultPath("Projects", "/Assets/logo.png")).toBe("Assets/logo.png");
  });

  it("decodes percent-encoded targets", () => {
    expect(joinVaultPath("My Notes", "My%20Image.png")).toBe("My Notes/My Image.png");
  });

  it("drops fragments from the resolved path", () => {
    expect(joinVaultPath("", "Note.md#Heading")).toBe("Note.md");
  });

  it("normalises Windows separators", () => {
    expect(joinVaultPath("Projects", "..\\Images\\a.png")).toBe("Images/a.png");
  });

  it("returns null for a blank target", () => {
    expect(joinVaultPath("Projects", "   ")).toBeNull();
  });
});

describe("resolveRelativePath", () => {
  it("resolves a sibling note", () => {
    expect(resolveRelativePath("Projects/Note.md", "Alpha.md")).toBe("Projects/Alpha.md");
  });

  it("resolves upward from a nested note", () => {
    expect(resolveRelativePath("Projects/Note.md", "../Inbox.md")).toBe("Inbox.md");
  });

  it("resolves from a root note", () => {
    expect(resolveRelativePath("Inbox.md", "Projects/Alpha.md")).toBe("Projects/Alpha.md");
  });
});

describe("fileExtension", () => {
  it("returns the lowercased extension of the last segment", () => {
    expect(fileExtension("docs/Report.PDF")).toBe("pdf");
    expect(fileExtension("archive.tar.gz")).toBe("gz");
  });

  it("ignores folders and fragments", () => {
    expect(fileExtension("a.b/c")).toBe("");
    expect(fileExtension("diagram.svg#fragment")).toBe("svg");
  });

  it("returns an empty string for names without an extension", () => {
    expect(fileExtension("Note")).toBe("");
    expect(fileExtension("")).toBe("");
  });
});

describe("url guards", () => {
  it("detects external http(s) urls", () => {
    expect(isExternalHttpUrl("https://example.com")).toBe(true);
    expect(isExternalHttpUrl("HTTP://example.com")).toBe(true);
    expect(isExternalHttpUrl("//example.com/a")).toBe(true);
    expect(isExternalHttpUrl("/api/vaults")).toBe(false);
    expect(isExternalHttpUrl("Projects/Alpha.md")).toBe(false);
    expect(isExternalHttpUrl("mailto:someone@example.com")).toBe(false);
  });

  it("detects any absolute url", () => {
    expect(isAbsoluteUrl("data:image/png;base64,abc")).toBe(true);
    expect(isAbsoluteUrl("blob:https://example.com/id")).toBe(true);
    expect(isAbsoluteUrl("mailto:someone@example.com")).toBe(true);
    expect(isAbsoluteUrl("assets/chart.png")).toBe(false);
    expect(isAbsoluteUrl("#heading")).toBe(false);
  });

  it("detects a file extension in the last segment", () => {
    expect(hasFileExtension("docs/report.pdf")).toBe(true);
    expect(hasFileExtension("Note.md")).toBe(true);
    expect(hasFileExtension("a.b/c")).toBe(false);
    expect(hasFileExtension("Note")).toBe(false);
  });
});
