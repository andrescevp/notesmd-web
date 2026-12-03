import ReactMarkdown, { type Components, defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";

import { remarkWikiLinks } from "../lib/remark-wiki";
import { WIKI_FILE_SCHEME, WIKI_NOTE_SCHEME } from "../lib/wiki";
import { MarkdownContext } from "./MarkdownContext";
import { MarkdownLink } from "./MarkdownLink";
import { MarkdownMedia } from "./MarkdownMedia";
import { MarkdownPre } from "./MarkdownPre";

export interface MarkdownViewProps {
  vault: string;
  notePath: string;
  content: string;
  onOpenNote: (path: string) => void;
  onOpenFile?: (path: string) => void;
}

/** Stable identity: a new map per render would remount every link and redraw Mermaid. */
const COMPONENTS: Components = {
  a: MarkdownLink,
  img: MarkdownMedia,
  pre: MarkdownPre,
};

const REMARK_PLUGINS = [remarkGfm, remarkWikiLinks];

/** Keep synthetic wiki schemes and inline data images; sanitise everything else. */
function urlTransform(url: string, key: string): string {
  if (url.startsWith(WIKI_NOTE_SCHEME) || url.startsWith(WIKI_FILE_SCHEME)) {
    return url;
  }
  if (key === "src" && /^(?:data|blob):/i.test(url)) {
    return url;
  }
  return defaultUrlTransform(url);
}

/**
 * Shared markdown renderer for notes: GFM, wiki/relative links, media embeds
 * and lazy Mermaid diagrams. Raw HTML stays disabled (no rehype-raw).
 */
export function MarkdownView({
  vault,
  notePath,
  content,
  onOpenNote,
  onOpenFile,
}: MarkdownViewProps) {
  return (
    <MarkdownContext.Provider value={{ vault, notePath, onOpenNote, onOpenFile }}>
      <div className="markdown-body" data-testid="markdown-view">
        <ReactMarkdown
          remarkPlugins={REMARK_PLUGINS}
          urlTransform={urlTransform}
          components={COMPONENTS}
        >
          {content}
        </ReactMarkdown>
      </div>
    </MarkdownContext.Provider>
  );
}
