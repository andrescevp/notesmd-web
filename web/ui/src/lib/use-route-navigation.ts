import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { dirname } from "./paths";
import {
  browseUrl,
  fileRouteUrl,
  graphUrl,
  noteUrl,
  type ParsedRoute,
  searchUrl,
  vaultUrl,
} from "./routes";

export interface RouteNavigation {
  route: ParsedRoute;
  /** Search box draft; restored from the URL when back/forward lands on search. */
  searchInput: string;
  setSearchInput: (value: string) => void;
  /** Folder the tree shows: browse path, or the dirname of a note/file. */
  currentFolder: string;
  selectVault: (name: string) => void;
  navigateFolder: (path: string) => void;
  openNote: (path: string) => void;
  openFile: (path: string) => void;
  openFileEntry: (entry: { path: string }) => void;
  submitSearch: () => void;
  clearSearch: () => void;
  changePage: (page: number) => void;
  toggleGraph: () => void;
}

function folderOf(route: ParsedRoute): string {
  if (route.kind === "browse") {
    return route.path;
  }
  if (route.kind === "note" || route.kind === "file") {
    return dirname(route.path);
  }
  return "";
}

/**
 * Every navigation callback writes a canonical URL and lets the route drive the
 * view, so no component keeps a second copy of the navigation state.
 */
export function useRouteNavigation(
  route: ParsedRoute,
  vault: string | null,
  onNavigate: () => void,
): RouteNavigation {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  // The graph is a detour: toggling it off returns to the view it covered.
  // The ref lives with this hook instance, so a reload or remount starts fresh
  // and a direct graph link closes to the vault root.
  const lastNonGraph = useRef<string | null>(null);
  const currentUrl = `${location.pathname}${location.search}`;

  useEffect(() => {
    if (route.kind === "search") {
      setSearchInput(route.query);
    }
  }, [route.kind, route.query]);

  useEffect(() => {
    if (route.kind !== "graph") {
      lastNonGraph.current = `${location.pathname}${location.search}`;
    }
  }, [location.pathname, location.search, route.kind]);

  /**
   * Skip a navigation whose target is the current URL: re-submitting the same
   * search or clicking the current folder must not create a dead history entry
   * that makes Back look broken. Transient UI (drawer, notice) still resets;
   * `replace` stays reserved for entries that must not be revisited (the graph
   * close).
   */
  const go = (url: string, options?: { replace?: boolean }) => {
    onNavigate();
    if (url === currentUrl) {
      return;
    }
    navigate(url, options);
  };

  const selectVault = (name: string) => {
    setSearchInput("");
    go(vaultUrl(name));
  };

  const navigateFolder = (path: string) => {
    if (vault) {
      go(browseUrl(vault, path));
    }
  };

  const openNote = (path: string) => {
    if (vault) {
      go(noteUrl(vault, path));
    }
  };

  /** Markdown links, search results and graph nodes all carry a vault path. */
  const openFile = (path: string) => {
    if (vault) {
      go(fileRouteUrl(vault, path));
    }
  };

  const openFileEntry = (entry: { path: string }) => openFile(entry.path);

  const submitSearch = () => {
    if (!vault) {
      return;
    }
    const query = searchInput.trim();
    go(query ? searchUrl(vault, query, 1) : vaultUrl(vault));
  };

  const clearSearch = () => {
    setSearchInput("");
    if (vault && route.kind === "search") {
      go(vaultUrl(vault));
    }
  };

  const changePage = (page: number) => {
    if (vault && route.kind === "search") {
      go(searchUrl(vault, route.query, page));
    }
  };

  const toggleGraph = () => {
    if (!vault) {
      return;
    }
    if (route.kind === "graph") {
      // Replace: Back after closing the graph must not reopen it. A direct
      // graph URL has no earlier in-app view, so it closes to the vault root.
      go(lastNonGraph.current ?? vaultUrl(vault), { replace: true });
      return;
    }
    go(graphUrl(vault));
  };

  return {
    route,
    searchInput,
    setSearchInput,
    currentFolder: folderOf(route),
    selectVault,
    navigateFolder,
    openNote,
    openFile,
    openFileEntry,
    submitSearch,
    clearSearch,
    changePage,
    toggleGraph,
  };
}
