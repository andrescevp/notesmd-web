import type { ComponentProps } from "react";

import { fileUrl } from "../api/client";
import { type MediaKind, mediaKindFromPath } from "../lib/media";
import { isAbsoluteUrl, resolveRelativePath } from "../lib/paths";
import { decodeWikiTarget, WIKI_FILE_SCHEME } from "../lib/wiki";
import { useMarkdownContext } from "./MarkdownContext";

export type MarkdownMediaProps = ComponentProps<"img"> & { node?: unknown };

const MEDIA_CLASS: Record<Exclude<MediaKind, "image">, string> = {
  video: "my-4 w-full rounded-lg border border-border",
  audio: "my-4 w-full",
};

/**
 * One renderer for markdown images and Obsidian embeds. Relative sources are
 * rewritten to the raw file endpoint and resolved against the current note;
 * absolute and data URLs pass through untouched.
 */
export function MarkdownMedia({ node, src, alt, title, ...rest }: MarkdownMediaProps) {
  void node;
  const { vault, notePath } = useMarkdownContext();

  if (!src) {
    return null;
  }

  const wikiTarget = decodeWikiTarget(src, WIKI_FILE_SCHEME);
  const rawSource = wikiTarget ?? src;
  const absolute = isAbsoluteUrl(rawSource);
  const resolved = absolute ? null : resolveRelativePath(notePath, rawSource);

  if (!absolute && !resolved) {
    return (
      <span title={`Unsafe media path: ${rawSource}`} className="text-muted-foreground">
        {alt ?? rawSource}
      </span>
    );
  }

  const kind = mediaKindFromPath(resolved ?? wikiTarget ?? rawSource) ?? "image";
  const url = resolved ? fileUrl(vault, resolved) : rawSource;
  const label = alt || resolved || rawSource;

  if (kind === "video") {
    return (
      // biome-ignore lint/a11y/useMediaCaption: vault media files have no caption track.
      <video
        src={url}
        controls
        preload="metadata"
        aria-label={label}
        className={MEDIA_CLASS.video}
      />
    );
  }

  if (kind === "audio") {
    return (
      // biome-ignore lint/a11y/useMediaCaption: vault audio files have no caption track.
      <audio
        src={url}
        controls
        preload="metadata"
        aria-label={label}
        className={MEDIA_CLASS.audio}
      />
    );
  }

  return <img src={url} alt={alt ?? ""} title={title} loading="lazy" {...rest} />;
}
