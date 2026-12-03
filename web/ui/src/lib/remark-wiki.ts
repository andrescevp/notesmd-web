import { mediaKindFromPath } from "./media";
import { parseWikiLink, wikiFileUrl, wikiNoteUrl } from "./wiki";

/**
 * Minimal mdast-shaped tree: remark plugins receive an untyped unist tree, so
 * only the fields this transformer touches are modelled here.
 */
interface MdNode {
  type: string;
  value?: string;
  url?: string;
  alt?: string | null;
  title?: string | null;
  children?: MdNode[];
}

const WIKI_PATTERN = /(!?)\[\[([^[\]\n]+)\]\]/;
const OPAQUE_NODES = new Set(["code", "inlineCode", "html", "link", "image"]);

function textNode(value: string): MdNode {
  return { type: "text", value };
}

function noteNode(target: string, label: string): MdNode {
  return { type: "link", url: wikiNoteUrl(target), title: null, children: [textNode(label)] };
}

function mediaNode(target: string, alt: string): MdNode {
  return { type: "image", url: wikiFileUrl(target), alt, title: null };
}

/** Returns replacement nodes, or null when the text has no usable wiki link. */
function transformText(value: string): MdNode[] | null {
  const pattern = new RegExp(WIKI_PATTERN.source, "g");
  const nodes: MdNode[] = [];
  let lastIndex = 0;
  let changed = false;

  for (let match = pattern.exec(value); match !== null; match = pattern.exec(value)) {
    const raw = match[0];
    const embedded = match[1] === "!";
    const link = parseWikiLink(match[2] ?? "", embedded);
    if (!link) {
      continue;
    }
    changed = true;
    if (match.index > lastIndex) {
      nodes.push(textNode(value.slice(lastIndex, match.index)));
    }
    if (link.embedded && mediaKindFromPath(link.target)) {
      nodes.push(mediaNode(link.target, link.alias ?? link.target));
    } else {
      nodes.push(noteNode(link.target, link.display));
    }
    lastIndex = match.index + raw.length;
  }

  if (!changed) {
    return null;
  }
  if (lastIndex < value.length) {
    nodes.push(textNode(value.slice(lastIndex)));
  }
  return nodes;
}

function walk(parent: MdNode): void {
  const children = parent.children;
  if (!children) {
    return;
  }

  const next: MdNode[] = [];
  for (const child of children) {
    if (child.type === "text" && typeof child.value === "string") {
      const replacement = transformText(child.value);
      if (replacement) {
        next.push(...replacement);
        continue;
      }
    } else if (!OPAQUE_NODES.has(child.type)) {
      walk(child);
    }
    next.push(child);
  }
  parent.children = next;
}

/** Turns `[[Target]]` / `![[asset]]` text into link and image nodes. */
export function remarkWikiLinks() {
  return (tree: unknown) => {
    walk(tree as MdNode);
  };
}
