# 2026-12-03 — rich previews, editor and neuron graph

## What landed

- **Backend:** tree entries for attachments; raw file streaming with
  Range/HEAD and CSP sandbox for HTML/XHTML/XML/SVG; `PUT /note` with a direct
  confined atomic write (2 MiB, byte-exact, no CLI `NormalizeContent`); bounded
  graph scan (2000 nodes/5000 links) and exact/basename wiki resolve. 130 Go
  tests.
- **Markdown UI:** `MarkdownView` with GFM, Mermaid (lazy, strict), wiki links
  (`[[T]]`, aliases/headings), relative `.md` links, images/video/audio embeds,
  and search `<mark>` highlighting. Mermaid error containers are cleaned and
  highlights use offset-correct matching.
- **File UI:** PDF iframe, sandboxed HTML, DOCX `mammoth`+DOMPurify, XLSX
  `read-excel-file`, CSV/TSV `papaparse`, text/JSON with 50 MiB guards, native
  images/video/audio, legacy `.doc`/`.xls` download fallback. Tree lists files.
- **Editor:** lazy `@uiw/react-md-editor`, 2 MiB, skips raw HTML in preview,
  saves through `PUT /note` and invalidates note/tree/graph.
- **Graph:** lazy `react-force-graph-2d`, dark neuron canvas (glow soma,
  synapse links, particles), folder/tag/orphan filters, highlight search,
  `#tag`, accessible node list (capped 200), dense-mode paint budget, reduced
  motion, debounced refit, cache-safe copies. 167 Vitest tests total.

## Verified

- `make -C web qa`, `make -C web qa-full` green: `govulncheck` clean,
  `osv-scanner` clean after the `katex` 0.18.10 override.
- Playwright pass on a throwaway vault with `web/testdata/assets/`: Mermaid,
  wiki links, image/video/audio, search highlight, HTML sandbox, PDF, DOCX,
  XLSX, CSV, TXT, editor save + API readback, graph search/filters, `#graph`,
  node list; only the expected sandboxed-script console message.
- Screenshots: `docs/testing/screenshots/2026-12-03/{rich-note,graph-neuron}.png`.

## Gotchas and decisions

- **Extend UI is a reference, not a dependency.** Its PDF/DOCX/XLSX viewers pull
  EmbedPDF/Extend AI and many shadcn primitives; the app uses focused
  native/lightweight viewers behind `FileView` instead (ADR-0003).
- **Editing bypasses the CLI.** `create --overwrite` runs `NormalizeContent`,
  which corrupts literal `\n`/`\t`/`\\`; the API writes atomically with a 2 MiB
  cap. Create/daily keep the 96 KiB argv cap.
- **`katex` transitive vulnerability** via Mermaid (0.16.47 → fixed 0.18.2) was
  pinned with a `pnpm-workspace.yaml` override to 0.18.10; package.json's
  `pnpm.overrides` is ignored by pnpm 12.
- **HTML sandbox:** the “Blocked script execution … sandboxed” console message
  in the browser pass is expected and proves scripts are disabled.
- `.xls`/`.doc` are legacy binary formats; only OOXML (.xlsx/.docx) is converted.
- Wiki embeds resolve note-relative; a global attachments folder may need a
  future asset resolver.
- The Chrome DevTools MCP was unavailable during the pass; Playwright with the
  system Chrome was used and the recipe is in `docs/testing/`.
