import { describe, expect, it } from "vitest";

import {
  decodeWikiTarget,
  parseWikiLink,
  WIKI_FILE_SCHEME,
  WIKI_NOTE_SCHEME,
  wikiFileUrl,
  wikiNoteUrl,
} from "./wiki";

describe("parseWikiLink", () => {
  it("parses a plain target", () => {
    expect(parseWikiLink("Projects/Alpha")).toEqual({
      target: "Projects/Alpha",
      alias: null,
      heading: null,
      display: "Projects/Alpha",
      embedded: false,
    });
  });

  it("parses an aliased target", () => {
    const link = parseWikiLink("Projects/Alpha|The alpha note");
    expect(link?.target).toBe("Projects/Alpha");
    expect(link?.alias).toBe("The alpha note");
    expect(link?.display).toBe("The alpha note");
  });

  it("parses a heading target", () => {
    const link = parseWikiLink("Projects/Alpha#Acceptance");
    expect(link?.target).toBe("Projects/Alpha");
    expect(link?.heading).toBe("Acceptance");
    expect(link?.display).toBe("Projects/Alpha > Acceptance");
  });

  it("drops a markdown extension from the target and display", () => {
    const link = parseWikiLink("Notes/Inbox.md");
    expect(link?.target).toBe("Notes/Inbox");
    expect(link?.display).toBe("Notes/Inbox");
  });

  it("treats a blank alias as absent", () => {
    expect(parseWikiLink("Alpha|")?.alias).toBeNull();
  });

  it("carries the embedded flag", () => {
    expect(parseWikiLink("clips/demo.mp4", true)?.embedded).toBe(true);
  });

  it("rejects empty or alias-only targets", () => {
    expect(parseWikiLink("")).toBeNull();
    expect(parseWikiLink("   ")).toBeNull();
    expect(parseWikiLink("#Heading only")).toBeNull();
    expect(parseWikiLink("|alias only")).toBeNull();
  });
});

describe("wiki urls", () => {
  it("round-trips note targets", () => {
    const url = wikiNoteUrl("Projects/Alpha");
    expect(url.startsWith(WIKI_NOTE_SCHEME)).toBe(true);
    expect(decodeWikiTarget(url, WIKI_NOTE_SCHEME)).toBe("Projects/Alpha");
  });

  it("round-trips file targets", () => {
    const url = wikiFileUrl("assets/My chart.png");
    expect(url.startsWith(WIKI_FILE_SCHEME)).toBe(true);
    expect(decodeWikiTarget(url, WIKI_FILE_SCHEME)).toBe("assets/My chart.png");
  });

  it("returns null for a different scheme", () => {
    expect(decodeWikiTarget("https://example.com", WIKI_NOTE_SCHEME)).toBeNull();
  });
});
