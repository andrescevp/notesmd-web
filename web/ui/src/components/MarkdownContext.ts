import { createContext, useContext } from "react";

export interface MarkdownContextValue {
  vault: string;
  notePath: string;
  onOpenNote: (path: string) => void;
  /** Opens a non-markdown vault file in the SPA file viewer. */
  onOpenFile?: (path: string) => void;
}

export const MarkdownContext = createContext<MarkdownContextValue | null>(null);

export function useMarkdownContext(): MarkdownContextValue {
  const value = useContext(MarkdownContext);
  if (!value) {
    throw new Error("Markdown components must render inside MarkdownView.");
  }
  return value;
}
