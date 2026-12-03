import { describe, expect, it } from "vitest";

import {
  browseUrl,
  decodePath,
  encodePath,
  fileRouteUrl,
  graphUrl,
  noteUrl,
  parseRoute,
  routeUrl,
  searchUrl,
  vaultUrl,
} from "./routes";

function parseUrl(url: string) {
  const parsed = new URL(url, "http://localhost");
  return parseRoute(parsed.pathname, parsed.search);
}

describe("encodePath/decodePath", () => {
  it("encodes every segment but keeps the separators", () => {
    expect(encodePath("My Notes/a#b?c.md")).toBe("My%20Notes/a%23b%3Fc.md");
  });

  it("round-trips spaces, hashes, question marks and accents", () => {
    const path = "Folder #1/Why? What's next ¿dónde?.md";
    expect(decodePath(encodePath(path))).toBe(path);
  });

  it("decodes each segment exactly once", () => {
    expect(decodePath("a%2520b")).toBe("a%20b");
  });

  it("tolerates malformed escapes instead of throwing", () => {
    expect(decodePath("100%/bad%2")).toBe("100%/bad%2");
  });

  it("normalises empty segments and blank paths", () => {
    expect(decodePath("/a//b/")).toBe("a/b");
    expect(decodePath("")).toBe("");
    expect(encodePath("")).toBe("");
  });
});

describe("parseRoute", () => {
  it("treats the site root and any path without a vault as home", () => {
    expect(parseRoute("/", "")).toEqual({
      vault: null,
      kind: "home",
      path: "",
      query: "",
      page: 1,
    });
    expect(parseRoute("/v", "")).toEqual(parseRoute("/", ""));
    expect(parseRoute("/elsewhere", "")).toEqual(parseRoute("/", ""));
  });

  it("parses the vault root as an empty browse route", () => {
    expect(parseRoute("/v/notes", "")).toEqual({
      vault: "notes",
      kind: "browse",
      path: "",
      query: "",
      page: 1,
    });
  });

  it("parses folder, note and file paths with encoded segments", () => {
    expect(parseRoute("/v/notes/browse/Projects/Sub", "")).toMatchObject({
      vault: "notes",
      kind: "browse",
      path: "Projects/Sub",
    });
    expect(parseRoute("/v/notes/note/Projects/Plan.md", "")).toMatchObject({
      vault: "notes",
      kind: "note",
      path: "Projects/Plan.md",
    });
    expect(parseRoute("/v/notes/file/assets/chart%20%231.png", "")).toMatchObject({
      vault: "notes",
      kind: "file",
      path: "assets/chart #1.png",
    });
  });

  it("decodes path segments exactly once", () => {
    expect(parseRoute("/v/notes/note/a%2520b.md", "")).toMatchObject({
      kind: "note",
      path: "a%20b.md",
    });
  });

  it("parses the graph route", () => {
    expect(parseRoute("/v/notes/graph", "")).toEqual({
      vault: "notes",
      kind: "graph",
      path: "",
      query: "",
      page: 1,
    });
  });

  it("parses the search query and page", () => {
    expect(parseRoute("/v/notes/search", "?q=hello%20world&page=3")).toEqual({
      vault: "notes",
      kind: "search",
      path: "",
      query: "hello world",
      page: 3,
    });
  });

  it("accepts the form-encoded plus sign in the query", () => {
    expect(parseRoute("/v/notes/search", "?q=hello+world&page=1")).toMatchObject({
      query: "hello world",
    });
  });

  it("falls back to page 1 for missing or invalid pages", () => {
    for (const search of ["?q=term", "?q=term&page=0", "?q=term&page=abc", "?q=term&page=2.5"]) {
      expect(parseRoute("/v/notes/search", search)).toMatchObject({ page: 1 });
    }
  });

  it("clamps a hand-edited page to a sane maximum", () => {
    expect(parseRoute("/v/notes/search", "?q=term&page=10000")).toMatchObject({ page: 10_000 });
    expect(parseRoute("/v/notes/search", "?q=term&page=10001")).toMatchObject({ page: 10_000 });
    expect(parseRoute("/v/notes/search", "?q=term&page=999999999")).toMatchObject({
      page: 10_000,
    });
  });

  it("treats a blank search query as the browse root", () => {
    expect(parseRoute("/v/notes/search", "?q=%20%20&page=2")).toEqual({
      vault: "notes",
      kind: "browse",
      path: "",
      query: "",
      page: 1,
    });
  });

  it("maps unknown sections and incomplete routes to the browse root", () => {
    for (const pathname of [
      "/v/notes/nope",
      "/v/notes/note",
      "/v/notes/file",
      "/v/notes/browse/",
      "/v/notes/graph/extra",
    ]) {
      expect(parseRoute(pathname, "")).toEqual({
        vault: "notes",
        kind: "browse",
        path: "",
        query: "",
        page: 1,
      });
    }
  });

  it("decodes the vault name once", () => {
    expect(parseRoute("/v/my%20vault", "")).toMatchObject({ vault: "my vault" });
  });

  it("tolerates trailing slashes", () => {
    expect(parseRoute("/v/notes/note/Inbox.md/", "")).toMatchObject({
      kind: "note",
      path: "Inbox.md",
    });
  });
});

describe("url builders", () => {
  it("builds canonical vault URLs", () => {
    expect(vaultUrl("my vault")).toBe("/v/my%20vault");
    expect(browseUrl("notes")).toBe("/v/notes");
    expect(browseUrl("notes", "")).toBe("/v/notes");
    expect(browseUrl("notes", "/")).toBe("/v/notes");
    expect(browseUrl("notes", "Projects/Sub Folder")).toBe("/v/notes/browse/Projects/Sub%20Folder");
    expect(noteUrl("notes", "Inbox.md")).toBe("/v/notes/note/Inbox.md");
    expect(fileRouteUrl("notes", "assets/chart #1.png")).toBe(
      "/v/notes/file/assets/chart%20%231.png",
    );
    expect(graphUrl("notes")).toBe("/v/notes/graph");
    expect(searchUrl("notes", "hello world", 2)).toBe("/v/notes/search?q=hello+world&page=2");
  });

  it("round-trips every built URL through the parser", () => {
    expect(parseUrl(browseUrl("notes", "Projects/Sub Folder"))).toEqual({
      vault: "notes",
      kind: "browse",
      path: "Projects/Sub Folder",
      query: "",
      page: 1,
    });
    expect(parseUrl(noteUrl("my vault", "Why? What's.md"))).toEqual({
      vault: "my vault",
      kind: "note",
      path: "Why? What's.md",
      query: "",
      page: 1,
    });
    expect(parseUrl(fileRouteUrl("notes", "assets/chart #1.png"))).toEqual({
      vault: "notes",
      kind: "file",
      path: "assets/chart #1.png",
      query: "",
      page: 1,
    });
    expect(parseUrl(graphUrl("notes"))).toMatchObject({ kind: "graph" });
    expect(parseUrl(searchUrl("notes", "a&b=c", 4))).toEqual({
      vault: "notes",
      kind: "search",
      path: "",
      query: "a&b=c",
      page: 4,
    });
  });

  it("builds canonical URLs from a parsed route", () => {
    expect(
      routeUrl(
        { vault: "notes", kind: "note", path: "Projects/Plan.md", query: "", page: 1 },
        "work",
      ),
    ).toBe("/v/work/note/Projects/Plan.md");
    expect(routeUrl({ vault: null, kind: "home", path: "", query: "", page: 1 }, "notes")).toBe(
      "/v/notes",
    );
    expect(
      routeUrl({ vault: "notes", kind: "browse", path: "", query: "", page: 1 }, "notes"),
    ).toBe("/v/notes");
    expect(
      routeUrl({ vault: "notes", kind: "browse", path: "Projects", query: "", page: 1 }, "notes"),
    ).toBe("/v/notes/browse/Projects");
    expect(
      routeUrl({ vault: "notes", kind: "search", path: "", query: "term", page: 3 }, "notes"),
    ).toBe("/v/notes/search?q=term&page=3");
  });
});
