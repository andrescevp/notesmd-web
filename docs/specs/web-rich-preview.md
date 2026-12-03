# Rich previews, editor and neuron graph — contract

Status: implemented and verified 2026-12-03.
Date: 2026-12-02.
Extends: [`web-mvp.md`](web-mvp.md) (all existing rules still apply).

## 1. Goal

Turn the note viewer into a document and media workspace:

- Mermaid diagrams, wiki/markdown links, relative images, video and audio.
- File previews for PDF, HTML, DOCX, XLSX/CSV, images, video, audio and text.
- Search-result highlighting.
- Markdown editing with `@uiw/react-md-editor`.
- An Obsidian-style graph view with filters/search, styled as a neuron network.

## 2. Backend additions

### 2.1 Tree entries

`GET /api/vaults/{vault}/tree?path=` keeps its shape but adds `type: "file"`:

```json
{"name":"report.pdf","path":"docs/report.pdf","type":"file","size":1234,"modified":"..."}
```

- `type` is `dir`, `note` (`.md`) or `file` (any other regular, non-dot file).
- Directories still sort first, then names; cap stays 500.
- Symlinks and dotfiles stay excluded.

### 2.2 Raw file streaming

`GET /api/vaults/{vault}/file?path=docs/report.pdf`

- Resolves the vault and confines the path exactly like note reads.
- Any regular non-dot file inside the vault; symlinks refused.
- Streams with `http.ServeContent` (Range/HEAD supported, no full read into
  memory).
- `Content-Type` by extension (fallback `application/octet-stream`).
- `Content-Disposition: inline; filename="..."`.
- `X-Content-Type-Options: nosniff`, `Cache-Control: private, max-age=60`.
- For `text/html`, `application/xhtml+xml`, `image/svg+xml` and any other
  `+xml`/XML type: `Content-Security-Policy: sandbox`.
- The file response must remove `X-Frame-Options` so PDF/HTML iframes can load;
  the page's other API responses keep `DENY`.
- Missing file `404`; invalid path `400`; symlink `404`; I/O `500`.

### 2.3 Update a note

`PUT /api/vaults/{vault}/note`

```json
{"path":"Folder/Note.md","content":"---\ntitle: X\n---\n\n# Body"}
```

- Requires the same write flag/headers/Origin/Host guards as create/daily.
- `path` must be an existing `.md` regular file in the vault; otherwise `404`.
- Content cap **2 MiB** for editing; body cap 4 MiB. (Create/daily remain
  96 KiB because they pass content as a CLI argv.)
- Writes directly in the vault with a confined, atomic temp-file + rename. This
  bypasses the CLI's `NormalizeContent`, so literal `\n`, `\\` and `\t`
  sequences in code/LaTeX/Windows paths are preserved byte-for-byte.
- `200 {"ok":true,"vault":"...","path":"Folder/Note.md"}`.
- `403` when writes are disabled; `400` invalid path/body; `413` too large.

### 2.4 Graph

`GET /api/vaults/{vault}/graph`

```json
{
  "vault": "notes",
  "nodes": [
    {"id":"Folder/Note.md","name":"Note.md","title":"Note","folder":"Folder",
     "tags":["project"],"size":1234,"modified":"..."}
  ],
  "links": [
    {"source":"Folder/Note.md","target":"Other.md","type":"wiki"}
  ],
  "truncated": false
}
```

- Scans `.md` files under the vault, skipping dot dirs/files and symlinks.
- Node `title` comes from frontmatter `title`, else the basename without `.md`.
- Tags come from frontmatter `tags`/`tag` (inline list or block list); best effort.
- Links: wiki `[[Target]]`, `[[Target|alias]]`, `[[Target#heading]]`, and
  markdown `[text](Target.md)`; external URLs, anchors and unresolved targets are
  skipped. Resolve by exact path first, then unique basename (case-insensitive).
- Caps: 2000 nodes, 5000 links; `truncated: true` when exceeded.
- Reads are bounded per file (2 MiB) and the request runs under the client
  context; a large vault must not load everything into HTTP memory at once.
- Errors: `404` unknown vault, `500` scan error.

### 2.5 Resolve a wiki target

`GET /api/vaults/{vault}/resolve?name=Folder/Note`

- Accepts a wiki target (path or basename, optional `#heading`, optional alias is
  stripped by the client).
- Returns `{"path":"Folder/Note.md","name":"Note.md"}` for the best match:
  exact path, then unique basename, case-insensitive; shortest path wins ties.
- `404` when no note matches; `400` empty name.

## 3. Frontend behaviour

### 3.1 Markdown rendering

- A shared `MarkdownView` replaces direct `ReactMarkdown` usage in the note view.
- Mermaid: fenced ` ```mermaid ` blocks render an SVG via lazy-loaded `mermaid`
  (`securityLevel: "strict"`, theme follows light/dark). Non-Mermaid code keeps
  the existing `<pre><code>`.
- Links:
  - external `http(s)` opens in a new tab with `rel="noreferrer noopener"`;
  - relative `.md` links open the note through the SPA state;
  - `[[Target]]` / `[[Target|alias]]` resolve via `/resolve` and open the note;
  - unresolved wiki links render as normal text with a title/aria hint.
- Images/media:
  - relative image `src` is rewritten to
    `/api/vaults/{vault}/file?path=<resolved>`;
  - `![[image.png]]` becomes an image;
  - `![[video.mp4]]` / `![[audio.mp3]]` render `<video controls>` / `<audio controls>`;
  - absolute/data URLs pass through.
- HTML files are previewed in a sandboxed iframe (no scripts); markdown raw HTML
  remains disabled.

### 3.2 File previews

Selecting a `type: "file"` tree entry opens `FileView`:

| Kind | Rendering |
|---|---|
| image (png/jpg/jpeg/gif/webp/avif/bmp/svg/ico) | `<img>` |
| video (mp4/webm/ogv/mov/m4v) | `<video controls>` |
| audio (mp3/wav/ogg/oga/m4a/flac/aac/opus) | `<audio controls>` |
| pdf | `<iframe>` to the raw file, full-height |
| html/htm | sandboxed `<iframe>` (no scripts) **or Source** tab with highlighted markup |
| code/data (json/jsonc/yaml/yml/xml/toml/ini/js/jsx/ts/tsx/go/py/sh/css/sql/rs/java/c/cpp/php/rb/diff/env/Dockerfile) | `CodePreview` with lazy highlight.js grammar + language badge, 200k-char display cap |
| docx | lazy `mammoth` → sanitized HTML; legacy `.doc` is download-only |
| xlsx | lazy `read-excel-file` → sheet selector + React table; legacy `.xls` is download-only |
| csv/tsv | the **same** `SpreadsheetPreview` as xlsx: papaparse → sheet list → same sheet viewer/DataTable |
| txt/log | plain-text `CodePreview` (no grammar) |
| other | metadata + download/open button |

- Header: name, path, size, modified, download link and a persisted
  **Width** selector (Narrow/Wide/Full, `notesmd-file-width`). Files opened from
  markdown links fetch metadata with a HEAD request when the tree entry has none.
- Tables keep content width (`w-max min-w-full`, nowrap cells) inside a
  scrollable `70vh` container, so wide CSV/TSV/XLSX sheets scroll horizontally
  instead of compressing columns.
- Size guard for all client-side conversion/text reading (50 MiB, checked via
  `Content-Length`/entry size; converters/text → download only when larger).
- No raw HTML injection: highlight.js escapes source before emitting token
  spans; DOMPurify sanitizes DOCX/XLSX HTML; tables are React nodes.

### 3.3 Search highlight

- Search result snippets and file names highlight every case-insensitive query
  match with `<mark>` (no `dangerouslySetInnerHTML`).
- The query is trimmed; no highlight for empty queries.

### 3.4 Editor

- An **Edit** action appears on `.md` notes when `writeEnabled` is true.
- `@uiw/react-md-editor` loads lazily; it edits the full raw content (frontmatter
  included), follows light/dark mode, and has Save/Cancel.
- Save calls `PUT /note` (2 MiB edit cap, direct atomic write); success invalidates the note, tree and graph queries,
  returns to the rendered view and shows a short status message.
- Errors are inline; the editor keeps the draft.
- Content > 2 MiB is blocked client-side with the limit message; create-note
  keeps its 96 KiB cap.

### 3.5 Graph view

- A **Graph** action in the header/sidebar switches the main pane to `GraphView`.
- Lazy-loaded `react-force-graph-3d` + `three` radiography brain: dark canvas,
  translucent procedural brain shell (hemispheres + cerebellum + point cloud),
  glowing neuron sprites sized by degree, synapse links and directional
  particles. A persisted 3D/2D toggle and an error boundary fall back to the 2D
  canvas on software/invalid WebGL.
- Filters: text search (title/path/tags, `#tag`), folder select, tag select,
  orphan-only toggle, reset; counts; `truncated` notice.
- Clicking a node opens its note. Matching search nodes are highlighted/dimmed;
  non-matching nodes remain visible but muted. An accessible, capped node list
  mirrors the canvas.
- Empty/loading/error states; a vault must be selected. Reduced motion disables
  particles, camera tweens and shell rotation.

## 4. Dependencies

Frontend: `mermaid`, `react-force-graph-3d`, `three`, `@uiw/react-md-editor`, `mammoth`,
`dompurify`, `read-excel-file`, `papaparse` (all lazy where possible). Backend:
stdlib only; no YAML dependency (simple frontmatter tag parser). The 2D
`react-force-graph-2d` canvas remains as the fallback renderer.

## 5. Acceptance criteria

- Existing API contract and tests stay green.
- New backend tests: tree file entries, raw file/range/HTML headers, update
  guards/limits, graph links/caps, resolve.
- Frontend tests: frontmatter still works; Mermaid detection/markdown media/link
  rewriting; search highlight; editor save; file-kind detection; graph filters.
- `make -C web qa` and `qa-full` green; production build succeeds.
- Browser pass: note with Mermaid/links/media, PDF/HTML/DOCX/XLSX/CSV previews,
  editor save, graph filters/search, light/dark, no console errors.
- No upstream CLI file modified; no private addresses in the public repo.
