# 2026-12-02 21:27 — frontmatter properties panel

## What changed

- `web/ui/src/lib/frontmatter.ts`: `splitFrontmatter` detects a leading
  `---` block (BOM/CRLF tolerant, empty mapping supported), parses the YAML with
  `yaml` 2.9.1, and returns `{data, body, raw, error}`. Malformed YAML or a
  non-mapping returns the original content plus an error; it never hides the
  note.
- `web/ui/src/components/FrontmatterPanel.tsx`: a **Properties** card with a
  two-column key/value grid. Scalar arrays (`tags`, `aliases`, ...) render as
  chips; nested objects fall back to a capped `<pre>` JSON block.
- `NoteView`: the panel sits above the markdown body; the body is rendered from
  the parsed body, so the `---` delimiters no longer appear as a horizontal rule.
- Tests: 7 parser cases + a NoteView integration case; 16 Vitest tests total.

## Verified

- Fixture `Inbox.md` (`title: Inbox`, `tags: [inbox, demo]`): panel shows
  `title → Inbox` and `tags → inbox, demo` chips; no raw `---`; light/dark
  screenshots in `docs/testing/screenshots/2026-12-02/frontmatter-{light,dark}.png`.
- Playwright pass on the rebuilt binary: no console errors.

## Gotchas

- The frontmatter regex needs an **optional** capture group; `---\n---` (empty
  mapping) otherwise fails to match.
- Biome rejects array-index React keys; chips use the scalar value as the key.
- Port 8788 is `lih-dashboard` on this host; the fixture browser pass used 8797.
- The YAML block is only recognized at the first byte (BOM allowed); a `---`
  later in the note is body content.
