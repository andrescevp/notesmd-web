import type { ComponentProps, MouseEvent } from "react";

import { fileUrl } from "../api/client";
import {
  hasFileExtension,
  isAbsoluteUrl,
  isExternalHttpUrl,
  resolveRelativePath,
} from "../lib/paths";
import { decodeWikiTarget, WIKI_NOTE_SCHEME } from "../lib/wiki";
import { useMarkdownContext } from "./MarkdownContext";
import { WikiLink } from "./WikiLink";

export type MarkdownLinkProps = ComponentProps<"a"> & { node?: unknown };

export function MarkdownLink({ node, href, children, ...rest }: MarkdownLinkProps) {
  void node;
  const { vault, notePath, onOpenNote, onOpenFile } = useMarkdownContext();

  const wikiTarget = href ? decodeWikiTarget(href, WIKI_NOTE_SCHEME) : null;
  if (wikiTarget) {
    return (
      <WikiLink vault={vault} target={wikiTarget} onOpenNote={onOpenNote}>
        {children}
      </WikiLink>
    );
  }

  if (!href || href.startsWith("#")) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  }

  if (isExternalHttpUrl(href)) {
    return (
      <a href={href} target="_blank" rel="noreferrer noopener" {...rest}>
        {children}
      </a>
    );
  }

  if (isAbsoluteUrl(href)) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  }

  const target = resolveRelativePath(notePath, href);
  if (!target) {
    return (
      <span title={`Unsafe link: ${href}`} className="text-muted-foreground">
        {children}
      </span>
    );
  }

  if (/\.md$/i.test(target)) {
    const open = (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      onOpenNote(target);
    };
    return (
      // biome-ignore lint/a11y/useValidAnchor: note navigation is handled by the SPA click handler.
      <a href="#" title={target} onClick={open} {...rest}>
        {children}
      </a>
    );
  }

  if (!hasFileExtension(target)) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  }

  if (onOpenFile) {
    const open = (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      onOpenFile(target);
    };
    return (
      // biome-ignore lint/a11y/useValidAnchor: file navigation is handled by the SPA click handler.
      <a href="#" title={target} onClick={open} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <a href={fileUrl(vault, target)} target="_blank" rel="noreferrer noopener" {...rest}>
      {children}
    </a>
  );
}
