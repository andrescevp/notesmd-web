/**
 * URL model for the web UI. Every navigation (vault, folder, note, file,
 * search, graph) lives in the address bar, so back/forward and shared links
 * restore the same view. The parser and the builders are pure and mirror each
 * other: a URL built here always parses back to the same route.
 *
 * Paths are vault-relative and slash separated. Each segment is encoded with
 * `encodeURIComponent` and decoded exactly once, so spaces, `#`, `?` and `%`
 * survive the trip without changing the segment structure.
 */

export type RouteKind = "home" | "browse" | "note" | "file" | "graph" | "search";

export interface ParsedRoute {
  /** Vault name from the URL; null on the site root. */
  vault: string | null;
  kind: RouteKind;
  /** Vault-relative folder (browse) or file/note path (note/file). */
  path: string;
  /** Search query, empty for every other kind. */
  query: string;
  /** 1-based search page, 1 for every other kind. */
  page: number;
}

const HOME: ParsedRoute = { vault: null, kind: "home", path: "", query: "", page: 1 };

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    // A malformed escape must not crash the app; keep the raw segment.
    return segment;
  }
}

/** Encode each path segment, keeping `/` as the separator. */
export function encodePath(path: string): string {
  return path.split("/").filter(Boolean).map(encodeURIComponent).join("/");
}

/** Decode each path segment exactly once, ignoring empty segments. */
export function decodePath(value: string): string {
  return value.split("/").filter(Boolean).map(decodeSegment).join("/");
}

/** Search pages are clamped so a hand-edited URL cannot ask for absurd offsets. */
const MAX_SEARCH_PAGE = 10_000;

function parsePage(raw: string | null): number {
  if (raw === null || raw === "") {
    return 1;
  }
  const page = Number(raw);
  return Number.isInteger(page) && page > 0 ? Math.min(page, MAX_SEARCH_PAGE) : 1;
}

function browseRoot(vault: string): ParsedRoute {
  return { vault, kind: "browse", path: "", query: "", page: 1 };
}

/**
 * Parse a pathname and its `?query` string into the route model. Unknown
 * sections, incomplete routes and blank searches fall back to the vault's
 * browse root; anything without a vault is `home` (the app replaces it with the
 * default vault once the vault list loads).
 *
 * The fallback is view-only: a non-canonical URL such as `/v/notes/whatever`
 * keeps rendering the browse root without rewriting the address bar. Only the
 * missing/unknown-vault redirect changes the URL.
 */
export function parseRoute(pathname: string, search = ""): ParsedRoute {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] !== "v" || segments.length < 2) {
    return HOME;
  }

  const vault = decodeSegment(segments[1] ?? "");
  if (!vault) {
    return HOME;
  }

  const section = segments[2];
  const rest = segments.slice(3);

  if (section === "note" || section === "file") {
    const path = decodePath(rest.join("/"));
    if (!path) {
      return browseRoot(vault);
    }
    return { vault, kind: section, path, query: "", page: 1 };
  }

  if (section === "graph" && rest.length === 0) {
    return { vault, kind: "graph", path: "", query: "", page: 1 };
  }

  if (section === "search" && rest.length === 0) {
    const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    const query = params.get("q") ?? "";
    if (!query.trim()) {
      return browseRoot(vault);
    }
    return {
      vault,
      kind: "search",
      path: "",
      query,
      page: parsePage(params.get("page")),
    };
  }

  if (section === undefined) {
    return browseRoot(vault);
  }

  if (section === "browse") {
    return { vault, kind: "browse", path: decodePath(rest.join("/")), query: "", page: 1 };
  }

  return browseRoot(vault);
}

export function vaultUrl(vault: string): string {
  return `/v/${encodeURIComponent(vault)}`;
}

function appendPath(base: string, path: string): string {
  const encoded = encodePath(path);
  return encoded ? `${base}/${encoded}` : base;
}

/** Canonical vault root is `/v/:vault`; folders add `/browse/<path>`. */
export function browseUrl(vault: string, path = ""): string {
  const encoded = encodePath(path);
  return encoded ? `${vaultUrl(vault)}/browse/${encoded}` : vaultUrl(vault);
}

export function noteUrl(vault: string, path: string): string {
  return appendPath(`${vaultUrl(vault)}/note`, path);
}

/**
 * Route URL for a file preview. The API client already exports `fileUrl` for
 * the raw-file endpoint, so the SPA route uses this distinct name.
 */
export function fileRouteUrl(vault: string, path: string): string {
  return appendPath(`${vaultUrl(vault)}/file`, path);
}

export function graphUrl(vault: string): string {
  return `${vaultUrl(vault)}/graph`;
}

export function searchUrl(vault: string, query: string, page = 1): string {
  const params = new URLSearchParams({ q: query, page: String(page) });
  return `${vaultUrl(vault)}/search?${params.toString()}`;
}

/**
 * Canonical URL for a parsed route rendered under `vault`. Used by the default
 * vault redirect so a deep link keeps its note/file/search sub-route.
 */
export function routeUrl(route: ParsedRoute, vault: string): string {
  switch (route.kind) {
    case "note":
      return route.path ? noteUrl(vault, route.path) : browseUrl(vault);
    case "file":
      return route.path ? fileRouteUrl(vault, route.path) : browseUrl(vault);
    case "graph":
      return graphUrl(vault);
    case "search":
      return route.query.trim() ? searchUrl(vault, route.query, route.page) : vaultUrl(vault);
    default:
      return route.path ? browseUrl(vault, route.path) : vaultUrl(vault);
  }
}
