import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createDailyNote,
  createNote,
  fetchHealth,
  fetchNote,
  fetchSearch,
  fetchTree,
  fetchVaults,
} from "./client";
import type { CreateNoteInput } from "./types";

export interface SearchCall {
  query: string;
  page: number;
}

export const queryKeys = {
  health: () => ["health"] as const,
  vaults: () => ["vaults"] as const,
  tree: (vault: string, path: string) => ["tree", vault, path] as const,
  note: (vault: string, path: string) => ["note", vault, path] as const,
  search: (vault: string, query: string, page: number) => ["search", vault, query, page] as const,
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
      }
    },
  });
}
