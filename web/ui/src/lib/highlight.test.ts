import { describe, expect, it } from "vitest";

import { splitHighlight } from "./highlight";

describe("splitHighlight", () => {
  it("splits a single case-insensitive match", () => {
    expect(splitHighlight("The term here", "term")).toEqual([
      { text: "The ", match: false, start: 0 },
      { text: "term", match: true, start: 4 },
      { text: " here", match: false, start: 8 },
    ]);
  });

  it("highlights every occurrence", () => {
    const segments = splitHighlight("TERM and term", "term");
    expect(segments.filter((segment) => segment.match).map((segment) => segment.text)).toEqual([
      "TERM",
      "term",
    ]);
  });

  it("trims the query", () => {
    expect(splitHighlight("a term", "  term  ").filter((segment) => segment.match)).toHaveLength(1);
  });

  it("returns one plain segment for an empty query", () => {
    expect(splitHighlight("anything", "   ")).toEqual([
      { text: "anything", match: false, start: 0 },
    ]);
  });

  it("returns one plain segment when nothing matches", () => {
    expect(splitHighlight("anything", "missing")).toEqual([
      { text: "anything", match: false, start: 0 },
    ]);
  });

  it("does not overlap matches", () => {
    expect(splitHighlight("aaa", "aa")).toEqual([
      { text: "aa", match: true, start: 0 },
      { text: "a", match: false, start: 2 },
    ]);
  });

  it("keeps original offsets when lowercasing changes length", () => {
    // "İ".toLowerCase() is two code units; offsets must still index the source.
    expect(splitHighlight("İstanbul", "stan")).toEqual([
      { text: "İ", match: false, start: 0 },
      { text: "stan", match: true, start: 1 },
      { text: "bul", match: false, start: 5 },
    ]);
  });

  it("highlights every match around a dotted capital I", () => {
    expect(splitHighlight("İa a", "a")).toEqual([
      { text: "İ", match: false, start: 0 },
      { text: "a", match: true, start: 1 },
      { text: " ", match: false, start: 2 },
      { text: "a", match: true, start: 3 },
    ]);
  });

  it("treats regex metacharacters in the query as literal text", () => {
    const segments = splitHighlight("a.b aXb a.b", ".");
    expect(segments.filter((segment) => segment.match).map((segment) => segment.text)).toEqual([
      ".",
      ".",
    ]);
    expect(segments.map((segment) => segment.text).join("")).toBe("a.b aXb a.b");
  });

  it("escapes brackets and parentheses in the query", () => {
    const text = "price (net) [usd]";
    const segments = splitHighlight(text, "(");
    expect(segments.filter((segment) => segment.match).map((segment) => segment.text)).toEqual([
      "(",
    ]);
    expect(segments.map((segment) => segment.text).join("")).toBe(text);
  });
});
