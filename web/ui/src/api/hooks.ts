import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createDailyNote,
  createNote,
  fetchFileText,
  fetchGraph,
  fetchHealth,
  fetchNote,
  fetchSearch,
  fetchTree,
  fetchVaults,
  resolveNote,
  updateNote,
} from "./client";
import type { CreateNoteInput, UpdateNoteInput } from "./types";

export interface SearchCall {
  query: string;
  page: number;
}

export const queryKeys = {
  health: () => ["health"] as const,
  vaults: () => ["vaults"] as const,
  tree: (vault: string, path: string) => ["tree", vault, path] as const,
  note: (vault: string, path: string) => ["note", vault, path] as const,
  fileText: (vault: string, path: string) => ["file-text", vault, path] as const,
  search: (vault: string, query: string, page: number) => ["search", vault, query, page] as const,
  resolve: (vault: string, name: string) => ["resolve", vault, name] as const,
  graph: (vault: string) => ["graph", vault] as const,
};

export function useHealth() {
  return useQuery({
    queryKey: queryKeys.health(),
    queryFn: fetchHealth,
    staleTime: 30_000,
  });
}

export function useVaults() {
  return useQuery({
    queryKey: queryKeys.vaults(),
    queryFn: fetchVaults,
    staleTime: 60_000,
  });
}

export function useTree(vault: string | null, path: string) {
  return useQuery({
    queryKey: queryKeys.tree(vault ?? "", path),
    queryFn: () => {
      if (!vault) {
        throw new Error("Select a vault to browse its notes.");
      }
      return fetchTree(vault, path);
    },
    enabled: vault !== null,
  });
}

export function useNote(vault: string | null, path: string | null) {
  return useQuery({
    queryKey: queryKeys.note(vault ?? "", path ?? ""),
    queryFn: () => {
      if (!vault || !path) {
        throw new Error("Select a note to open it.");
      }
      return fetchNote(vault, path);
    },
    enabled: Boolean(vault && path),
  });
}

/**
 * Raw text of a vault file for text/CSV previews. It refetches when the file
 * changes; the raw endpoint sends a short private cache lifetime.
 */
export function useFileText(vault: string | null, path: string | null) {
  return useQuery({
    queryKey: queryKeys.fileText(vault ?? "", path ?? ""),
    queryFn: () => {
      if (!vault || !path) {
        throw new Error("Select a file to preview it.");
      }
      return fetchFileText(vault, path);
    },
    enabled: Boolean(vault && path),
  });
}

export function useSearch(vault: string | null, call: SearchCall | null) {
  return useQuery({
    queryKey: queryKeys.search(vault ?? "", call?.query ?? "", call?.page ?? 1),
    queryFn: () => {
      if (!vault || !call) {
        throw new Error("Search is not ready.");
      }
      return fetchSearch(vault, call.query, call.page);
    },
    enabled: Boolean(vault && call),
    placeholderData: (previous) => previous,
  });
}

/**
 * Link graph of the selected vault. The scan reads every note, so the result
 * is cached for a minute and refreshed explicitly through the header button.
 */
export function useGraph(vault: string | null) {
  return useQuery({
    queryKey: queryKeys.graph(vault ?? ""),
    queryFn: () => {
      if (!vault) {
        throw new Error("Select a vault to view its graph.");
      }
      return fetchGraph(vault);
    },
    enabled: Boolean(vault),
    staleTime: 60_000,
  });
}

/**
 * Wiki links resolve eagerly so unresolved targets can render as plain text
 * instead of a dead link. A resolve result never goes stale while the SPA is
 * open; the note path it returns is stable for a given vault.
 */
export function useWikiTarget(vault: string | null, name: string) {
  return useQuery({
    queryKey: queryKeys.resolve(vault ?? "", name),
    queryFn: () => {
      if (!vault) {
        throw new Error("Select a vault first.");
      }
      return resolveNote(vault, name);
    },
    enabled: Boolean(vault && name),
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useCreateNote(vault: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateNoteInput) => {
      if (!vault) {
        return Promise.reject(new Error("Select a vault first."));
      }
      return createNote(vault, input);
    },
    onSuccess: () => {
      if (vault) {
        void queryClient.invalidateQueries({ queryKey: ["tree", vault] });
        // A new note adds a graph node and possibly links into existing notes.
        void queryClient.invalidateQueries({ queryKey: queryKeys.graph(vault) });
      }
    },
  });
}

export function useDailyNote(vault: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => {
      if (!vault) {
        return Promise.reject(new Error("Select a vault first."));
      }
      return createDailyNote(vault);
    },
    onSuccess: () => {
      if (vault) {
        void queryClient.invalidateQueries({ queryKey: ["tree", vault] });
        void queryClient.invalidateQueries({ queryKey: queryKeys.graph(vault) });
      }
    },
  });
}

/**
 * Saving replaces the note body, which can change content, size and any wiki
 * links in the vault, so the note, its folders and the graph all go stale.
 */
export function useUpdateNote(vault: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateNoteInput) => {
      if (!vault) {
        return Promise.reject(new Error("Select a vault first."));
      }
      return updateNote(vault, input.path, input.content);
    },
    onSuccess: (_response, input) => {
      if (!vault) {
        return;
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.note(vault, input.path) });
      void queryClient.invalidateQueries({ queryKey: ["tree", vault] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.graph(vault) });
    },
  });
}
