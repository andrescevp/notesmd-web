export interface HighlightSegment {
  text: string;
  match: boolean;
  /** Offset of the segment in the original text; also a stable React key. */
  start: number;
}

const REGEXP_METACHARACTERS = /[.*+?^${}()|[\]\\]/g;

function escapeRegExp(value: string): string {
  return value.replace(REGEXP_METACHARACTERS, "\\$&");
}

/**
 * Splits `text` into plain and matching segments for case-insensitive
 * highlighting. The query is trimmed; a blank query never highlights.
 *
 * Matching runs on the original string with an escaped, case-insensitive
 * regex. Lowercasing first would shift the offsets whenever a character's
 * lowercase form changes length (for example the Turkish dotted capital İ),
 * which would wrap the wrong characters.
 */
export function splitHighlight(text: string, query: string): HighlightSegment[] {
  const needle = query.trim();
  if (!needle || !text) {
    return [{ text, match: false, start: 0 }];
  }

  const pattern = new RegExp(escapeRegExp(needle), "gi");
  const segments: HighlightSegment[] = [];
  let cursor = 0;

  for (let match = pattern.exec(text); match !== null; match = pattern.exec(text)) {
    const start = match.index;
    const end = start + match[0].length;
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), match: false, start: cursor });
    }
    segments.push({ text: text.slice(start, end), match: true, start });
    cursor = end;
  }

  if (segments.length === 0) {
    return [{ text, match: false, start: 0 }];
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), match: false, start: cursor });
  }
  return segments;
}
