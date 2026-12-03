/**
 * Obsidian wiki links are not markdown, so they are parsed here and rewritten
 * into mdast link/image nodes by remark-wiki.ts. The synthetic URL schemes let
 * the renderers tell wiki links apart from ordinary markdown urls.
 */

export const WIKI_NOTE_SCHEME = "wiki-note:";
export const WIKI_FILE_SCHEME = "wiki-file:";

export interface WikiLink {
  /** Vault-relative target without fragment or `.md` suffix. */
  target: string;
  alias: string | null;
  heading: string | null;
  display: string;
  embedded: boolean;
}

export function parseWikiLink(inner: string, embedded = false): WikiLink | null {
  const [pathAndHeading = "", ...aliasParts] = inner.split("|");
  const [pathPart = "", ...headingParts] = pathAndHeading.split("#");
  const rawTarget = pathPart.trim();
  if (!rawTarget) {
    return null;
  }

  const heading = headingParts.join("#").trim();
  const target = rawTarget.replace(/\.md$/i, "");
  const alias = aliasParts.join("|").trim() || null;
  const display = alias ?? (heading ? `${target} > ${heading}` : target);

  return { target, alias, heading: heading || null, display, embedded };
}

export function wikiNoteUrl(target: string): string {
  return `${WIKI_NOTE_SCHEME}${encodeURIComponent(target)}`;
}

export function wikiFileUrl(target: string): string {
  return `${WIKI_FILE_SCHEME}${encodeURIComponent(target)}`;
}

export function decodeWikiTarget(url: string, scheme: string): string | null {
  if (!url.startsWith(scheme)) {
    return null;
  }
  try {
    return decodeURIComponent(url.slice(scheme.length));
  } catch {
    return null;
  }
}
