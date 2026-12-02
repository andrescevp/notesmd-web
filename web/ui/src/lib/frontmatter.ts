import { parse as parseYaml } from "yaml";

export interface FrontmatterResult {
  /** Parsed YAML mapping, or null when there is no valid frontmatter. */
  data: Record<string, unknown> | null;
  /** Markdown body with the frontmatter block removed (or the original content on error). */
  body: string;
  /** Raw YAML between the delimiters, when present. */
  raw?: string;
  /** Parse/validation message; the UI shows it and keeps the raw content. */
  error?: string;
}

// A frontmatter block starts at the first byte (BOM allowed), opens with a
// `---` line and closes with the next `---` line. The YAML block is optional,
// so an empty `---\n---` mapping is valid.
const FRONTMATTER = /^---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/;

export function splitFrontmatter(content: string): FrontmatterResult {
  const normalized = content.replace(/^\uFEFF/, "");
  const match = FRONTMATTER.exec(normalized);
  if (!match) {
    return { data: null, body: content };
  }

  const raw = match[1] ?? "";
  const body = normalized.slice(match[0].length).replace(/^\r?\n/, "");

  try {
    const parsed = parseYaml(raw, { maxAliasCount: 100 });
    if (parsed === null || parsed === undefined) {
      return { data: {}, body, raw };
    }
    if (typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        data: null,
        body: content,
        error: "frontmatter must be a key/value mapping",
      };
    }
    return { data: parsed as Record<string, unknown>, body, raw };
  } catch (error) {
    return {
      data: null,
      body: content,
      error: error instanceof Error ? error.message : "invalid YAML frontmatter",
    };
  }
}
