import { describe, expect, it } from "vitest";

import { splitFrontmatter } from "./frontmatter";

describe("splitFrontmatter", () => {
  it("parses YAML frontmatter and strips it from the body", () => {
    const result = splitFrontmatter(
      "---\ntitle: Inbox\ntags:\n  - inbox\n  - demo\n---\n\n# Body\n",
    );
    expect(result.data).toEqual({ title: "Inbox", tags: ["inbox", "demo"] });
    expect(result.body.trim()).toBe("# Body");
    expect(result.error).toBeUndefined();
  });

  it("returns the content unchanged when there is no frontmatter", () => {
    const content = "# Title\n---\nnot: frontmatter";
    const result = splitFrontmatter(content);
    expect(result.data).toBeNull();
    expect(result.body).toBe(content);
  });

  it("reports malformed YAML and keeps the original content", () => {
    const content = "---\ntitle: [unclosed\n---\n# Body";
    const result = splitFrontmatter(content);
    expect(result.data).toBeNull();
    expect(result.body).toBe(content);
    expect(result.error).toBeTruthy();
  });

  it("rejects a YAML document that is not a mapping", () => {
    const result = splitFrontmatter("---\njust a string\n---\n");
    expect(result.data).toBeNull();
    expect(result.error).toBeTruthy();
  });

  it("ignores a separator that is not the first line", () => {
    const result = splitFrontmatter("\n---\ntitle: nope\n---\n");
    expect(result.data).toBeNull();
  });

  it("handles CRLF delimiters", () => {
    const result = splitFrontmatter("---\r\ntitle: Windows\r\n---\r\n# Body");
    expect(result.data).toEqual({ title: "Windows" });
    expect(result.body.trim()).toBe("# Body");
  });

  it("accepts an empty mapping", () => {
    const result = splitFrontmatter("---\n---\n# Body");
    expect(result.data).toEqual({});
    expect(result.body.trim()).toBe("# Body");
  });
});
