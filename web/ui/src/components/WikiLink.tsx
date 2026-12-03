import type { ReactNode } from "react";

import { useWikiTarget } from "../api/hooks";

export interface WikiLinkProps {
  vault: string;
  target: string;
  onOpenNote: (path: string) => void;
  children: ReactNode;
}

/**
 * Resolves an Obsidian `[[target]]` to a vault path. Unresolved targets stay
 * visible as muted text with a hint and never navigate.
 */
export function WikiLink({ vault, target, onOpenNote, children }: WikiLinkProps) {
  const resolution = useWikiTarget(vault, target);
  const resolved = resolution.data;

  if (resolved) {
    return (
      // biome-ignore lint/a11y/useValidAnchor: note navigation is handled by the SPA click handler.
      <a
        href="#"
        title={resolved.path}
        onClick={(event) => {
          event.preventDefault();
          onOpenNote(resolved.path);
        }}
      >
        {children}
      </a>
    );
  }

  if (resolution.isPending) {
    return (
      <span aria-busy="true" className="text-muted-foreground">
        {children}
      </span>
    );
  }

  return (
    <span
      title={`Unresolved wiki link: ${target}`}
      className="cursor-help text-muted-foreground underline decoration-dotted underline-offset-2"
    >
      {children}
    </span>
  );
}
