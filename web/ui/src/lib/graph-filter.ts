import type { GraphLink, GraphNode, GraphResponse } from "../api/types";

export interface GraphFilters {
  /** Case-insensitive match on title, path and tags. */
  query?: string;
  /** Exact folder match; `null` (default) keeps every folder, `""` keeps root notes. */
  folder?: string | null;
  /** Exact tag match; `null` (default) keeps every tag. */
  tag?: string | null;
  /** Keep only nodes with no surviving link in the filtered graph. */
  orphansOnly?: boolean;
}

export interface GraphCounts {
  nodes: number;
  links: number;
  totalNodes: number;
  totalLinks: number;
  /** Nodes with degree zero inside the filtered node set, before link pruning. */
  orphans: number;
}

export interface FilteredGraph {
  nodes: GraphNode[];
  links: GraphLink[];
  counts: GraphCounts;
}

function normalizeQuery(query: string | undefined): string {
  const trimmed = (query ?? "").trim().toLowerCase();
  // The tag select renders "#tag" and the placeholder advertises "#tag", so a
  // leading hash is part of the user's phrasing, not of the tag value.
  return trimmed.startsWith("#") ? trimmed.slice(1).trim() : trimmed;
}

/** Degree of every node, counting a link once for each endpoint. */
export function nodeDegree(links: readonly GraphLink[]): Map<string, number> {
  const degree = new Map<string, number>();
  for (const link of links) {
    degree.set(link.source, (degree.get(link.source) ?? 0) + 1);
    degree.set(link.target, (degree.get(link.target) ?? 0) + 1);
  }
  return degree;
}

export function matchesQuery(node: GraphNode, query: string): boolean {
  const needle = normalizeQuery(query);
  if (!needle) {
    return true;
  }
  const haystack = [node.title, node.path, ...node.tags].join("\n").toLowerCase();
  return haystack.includes(needle);
}

function passesFilters(node: GraphNode, query: string, filters: GraphFilters): boolean {
  if (!matchesQuery(node, query)) {
    return false;
  }
  if (filters.folder != null && node.folder !== filters.folder) {
    return false;
  }
  if (filters.tag != null && !node.tags.includes(filters.tag)) {
    return false;
  }
  return true;
}

/**
 * Pure filter over a graph response.
 *
 * Orphans are computed on the node set that survives search/folder/tag, using
 * only links whose two endpoints survive too, and *before* the orphans-only
 * toggle prunes those links. A node therefore counts as an orphan when its
 * neighbourhood was filtered away, not only when the vault has no links at all.
 */
export function filterGraph(graph: GraphResponse, filters: GraphFilters = {}): FilteredGraph {
  const query = normalizeQuery(filters.query);
  const base = graph.nodes.filter((node) => passesFilters(node, query, filters));
  const baseIds = new Set(base.map((node) => node.id));
  const inducedLinks = graph.links.filter(
    (link) => baseIds.has(link.source) && baseIds.has(link.target),
  );
  const degree = nodeDegree(inducedLinks);
  const orphanNodes = base.filter((node) => (degree.get(node.id) ?? 0) === 0);
  const nodes = filters.orphansOnly ? orphanNodes : base;
  const ids = new Set(nodes.map((node) => node.id));
  const links = filters.orphansOnly
    ? []
    : inducedLinks.filter((link) => ids.has(link.source) && ids.has(link.target));

  return {
    nodes,
    links,
    counts: {
      nodes: nodes.length,
      links: links.length,
      totalNodes: graph.nodes.length,
      totalLinks: graph.links.length,
      orphans: orphanNodes.length,
    },
  };
}

export function graphFolders(nodes: readonly GraphNode[]): string[] {
  return [...new Set(nodes.map((node) => node.folder))].sort((a, b) => a.localeCompare(b));
}

export function graphTags(nodes: readonly GraphNode[]): string[] {
  return [...new Set(nodes.flatMap((node) => node.tags))].sort((a, b) => a.localeCompare(b));
}
