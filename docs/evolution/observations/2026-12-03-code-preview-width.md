# 2026-12-03 15:08 — syntax-highlighted files and table width

## What changed

- **Code/data preview:** `CodePreview` fetches through the 50 MiB guard, pretty-
  prints JSON, caps display at 200k chars and highlights with a lazily loaded
  highlight.js grammar (`json`, `yaml`, `xml`, `javascript`, `typescript`, `go`,
  `python`, `bash`, `css`, `markdown`, `sql`, `rust`, `java`, `c`, `cpp`,
  `php`, `ruby`, `ini`, `dockerfile`, `diff`). Extension map: HTML→xml,
  TOML→ini, unknown→plaintext; language badge and truncation download link.
- **HTML:** rendered sandboxed Preview and highlighted Source tabs.
- **Tables:** CSV/TSV and XLSX now use one `SpreadsheetPreview` (sheet selector
  only when >1) and one `DataTable`; table is `w-max min-w-full` with
  `whitespace-nowrap` inside a 70vh `overflow-auto` container.
- **Width:** persisted `notesmd-file-width` Narrow/Wide/Full selector; Full uses
  `max-w-none`, and the preview container exposes `data-preview-width`.
- **Security:** highlight.js escapes source before emitting token spans; no raw
  user HTML; HTML source is rendered as code, not executed.

## Verified

- 281 Vitest tests / 39 files, 130 Go; `qa-full` clean.
- Browser: JSON/YAML/XML/TS/CSS tokens, HTML Source tab, CSV/TSV/XLSX shared
  viewer, width persistence across reload, 28-column `wide.csv` horizontal
  overflow (`scrollWidth > clientWidth`), only the expected sandboxed-script
  console message.
- Screenshots: `docs/testing/screenshots/2026-12-03/code-{json,wide-table}.png`.

## Gotchas

- `text` kind was removed: `.txt/.log` now use `CodePreview` with a plain-text
  grammar; the 50 MiB guard is unchanged.
- JSON is pretty-printed before the 200k cap, so expanded JSON can truncate.
- Tables use nowrap by design; long cells widen the table and the container
  scrolls instead of wrapping.
- The width preference is browser-local, not per file.
- Highlight.js language chunks are lazy; unknown extensions stay plaintext.
