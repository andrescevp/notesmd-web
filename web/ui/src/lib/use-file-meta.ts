import { useEffect, useState } from "react";
import { fetchFileMeta } from "../api/client";
import type { TreeEntry } from "../api/types";

export type MetaStatus = "loading" | "ready" | "error";

interface FileMetaState {
  path: string;
  size?: number;
  modified?: string;
  status: MetaStatus;
}

function initialMeta(entry: TreeEntry): FileMetaState {
  return {
    path: entry.path,
    size: entry.size,
    modified: entry.modified,
    status: typeof entry.size === "number" ? "ready" : "loading",
  };
}

/**
 * Tree entries carry size/modified; files opened from markdown links do not.
 * For those, HEAD the raw endpoint once so the header is complete and the
 * conversion guard cannot be bypassed. State for another path is ignored until
 * the effect catches up, so a previous file's size never applies to this one.
 */
export function useFileMeta(vault: string, entry: TreeEntry) {
  const [state, setState] = useState<FileMetaState>(() => initialMeta(entry));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // `attempt` is a retry nonce: reading it only restarts the effect.
    void attempt;
    if (typeof entry.size === "number") {
      setState({ path: entry.path, size: entry.size, modified: entry.modified, status: "ready" });
      return;
    }
    let active = true;
    setState({ path: entry.path, modified: entry.modified, status: "loading" });
    fetchFileMeta(vault, entry.path).then(
      (meta) => {
        if (active) {
          setState({ path: entry.path, ...meta, status: "ready" });
        }
      },
      () => {
        if (active) {
          setState({ path: entry.path, modified: entry.modified, status: "error" });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [vault, entry.path, entry.size, entry.modified, attempt]);

  const current = state.path === entry.path ? state : initialMeta(entry);
  return { ...current, retry: () => setAttempt((value) => value + 1) };
}
