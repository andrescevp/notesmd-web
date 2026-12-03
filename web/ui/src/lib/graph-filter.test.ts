import { describe, expect, it } from "vitest";

import type { GraphResponse } from "../api/types";
import { filterGraph, graphFolders, graphTags, matchesQuery, nodeDegree } from "./graph-filter";

const GRAPH: GraphResponse = {
  vault: "fixture",
  truncated: false,
  nodes: [
    {
      id: "Inbox.md",
      path: "Inbox.md",
      name: "Inbox.md",
      title: "Inbox",
      folder: "",
      tags: ["inbox", "demo"],
      size: 100,
      modified: "2026-12-02T18:00:00Z",
    },
    {
      id: "Projects/Alpha.md",
      path: "Projects/Alpha.md",
      name: "Alpha.md",
      title: "Alpha",
      folder: "Projects",
      tags: ["project"],
      size: 200,
      modified: "2026-12-02T18:00:00Z",
    },
    {
      id: "Projects/Beta.md",
      path: "Projects/Beta.md",
      name: "Beta.md",
      title: "Beta",
      folder: "Projects",
      tags: ["project", "demo"],
      size: 300,
      modified: "2026-12-02T18:00:00Z",
    },
    {
      id: "Templates/Daily.md",
      path: "Templates/Daily.md",
      name: "Daily.md",
      title: "Daily",
      folder: "Templates",
      tags: ["template"],
      size: 50,
      modified: "2026-12-02T18:00:00Z",
    },
  ],
  links: [
    { source: "Inbox.md", target: "Projects/Alpha.md", type: "wiki" },
    { source: "Inbox.md", target: "Projects/Beta.md", type: "wiki" },
    { source: "Projects/Beta.md", target: "Inbox.md", type: "markdown" },
  ],
};

describe("filterGraph", () => {
  it("returns every node and link for an empty filter set", () => {
    const result = filterGraph(GRAPH, {});
    expect(result.nodes).toHaveLength(4);
    expect(result.links).toHaveLength(3);
    expect(result.counts).toEqual({
      nodes: 4,
      links: 3,
      totalNodes: 4,
      totalLinks: 3,
      orphans: 1,
    });
  });

  it("matches title, path and tags case-insensitively", () => {
    expect(filterGraph(GRAPH, { query: "alph" }).nodes.map((node) => node.id)).toEqual([
      "Projects/Alpha.md",
    ]);
    expect(filterGraph(GRAPH, { query: "PROJECTS/" }).nodes.map((node) => node.id)).toEqual([
      "Projects/Alpha.md",
      "Projects/Beta.md",
    ]);
    expect(filterGraph(GRAPH, { query: "TEMPLATE" }).nodes.map((node) => node.id)).toEqual([
      "Templates/Daily.md",
    ]);
  });

  it("strips a single leading hash so the #tag placeholder works", () => {
    const expected = ["Templates/Daily.md"];
    expect(filterGraph(GRAPH, { query: "#template" }).nodes.map((node) => node.id)).toEqual(
      expected,
    );
    expect(filterGraph(GRAPH, { query: "  #TEMPLATE  " }).nodes.map((node) => node.id)).toEqual(
      expected,
    );
    expect(filterGraph(GRAPH, { query: "template" }).nodes.map((node) => node.id)).toEqual(
      expected,
    );
    expect(matchesQuery(GRAPH.nodes[3], "#Daily")).toBe(true);
  });

  it("treats a bare hash as no filter", () => {
    expect(filterGraph(GRAPH, { query: "#" }).nodes).toHaveLength(4);
  });

  it("ignores surrounding whitespace in the query", () => {
    expect(filterGraph(GRAPH, { query: "   " }).nodes).toHaveLength(4);
  });

  it("filters by folder and by tag", () => {
    expect(filterGraph(GRAPH, { folder: "Projects" }).nodes.map((node) => node.id)).toEqual([
      "Projects/Alpha.md",
      "Projects/Beta.md",
    ]);
    expect(filterGraph(GRAPH, { folder: "" }).nodes.map((node) => node.id)).toEqual(["Inbox.md"]);
    expect(filterGraph(GRAPH, { tag: "demo" }).nodes.map((node) => node.id)).toEqual([
      "Inbox.md",
      "Projects/Beta.md",
    ]);
  });

  it("combines filters with AND semantics", () => {
    const result = filterGraph(GRAPH, { query: "a", folder: "Projects", tag: "project" });
    expect(result.nodes.map((node) => node.id)).toEqual(["Projects/Alpha.md", "Projects/Beta.md"]);
  });

  it("keeps only links whose two endpoints survive the node filters", () => {
    const result = filterGraph(GRAPH, { folder: "Projects" });
    expect(result.links).toEqual([]);
    expect(result.links).toHaveLength(0);
    expect(result.counts.links).toBe(0);
    expect(result.counts.totalLinks).toBe(3);

    const withInbox = filterGraph(GRAPH, { query: "inbox" });
    expect(withInbox.nodes).toHaveLength(1);
    expect(withInbox.links).toHaveLength(0);
  });

  it("computes orphans against the filtered node set before pruning links", () => {
    // Alpha and Beta are linked to each other in the filters below only via Inbox,
    // so both become orphans once the folder excludes Inbox.
    const projects = filterGraph(GRAPH, { folder: "Projects" });
    expect(projects.counts.orphans).toBe(2);

    const all = filterGraph(GRAPH, {});
    expect(all.counts.orphans).toBe(1);

    const orphansOnly = filterGraph(GRAPH, { orphansOnly: true });
    expect(orphansOnly.nodes.map((node) => node.id)).toEqual(["Templates/Daily.md"]);
    expect(orphansOnly.links).toHaveLength(0);
  });

  it("applies orphansOnly after the other filters", () => {
    const result = filterGraph(GRAPH, { folder: "Projects", orphansOnly: true });
    expect(result.nodes.map((node) => node.id)).toEqual(["Projects/Alpha.md", "Projects/Beta.md"]);
    const linked = filterGraph(GRAPH, { tag: "project", orphansOnly: true });
    expect(linked.nodes).toHaveLength(2);
  });

  it("reports zero counts and no orphans for an empty graph", () => {
    const result = filterGraph({ vault: "x", nodes: [], links: [], truncated: false }, {});
    expect(result.nodes).toEqual([]);
    expect(result.links).toEqual([]);
    expect(result.counts).toEqual({
      nodes: 0,
      links: 0,
      totalNodes: 0,
      totalLinks: 0,
      orphans: 0,
    });
  });
});

describe("graph helpers", () => {
  it("lists unique sorted folders and tags", () => {
    expect(graphFolders(GRAPH.nodes)).toEqual(["", "Projects", "Templates"]);
    expect(graphTags(GRAPH.nodes)).toEqual(["demo", "inbox", "project", "template"]);
  });

  it("counts node degree across both link directions", () => {
    const degree = nodeDegree(GRAPH.links);
    expect(degree.get("Inbox.md")).toBe(3);
    expect(degree.get("Projects/Alpha.md")).toBe(1);
    expect(degree.get("Projects/Beta.md")).toBe(2);
    expect(degree.get("Templates/Daily.md")).toBeUndefined();
  });

  it("detects a query match on title, path and tags", () => {
    expect(matchesQuery(GRAPH.nodes[3], "daily")).toBe(true);
    expect(matchesQuery(GRAPH.nodes[3], "TEMPLATES")).toBe(true);
    expect(matchesQuery(GRAPH.nodes[3], "alpha")).toBe(false);
    expect(matchesQuery(GRAPH.nodes[3], "")).toBe(true);
  });
});
