# ADR-0003 — Rich previews, direct note editing and the neuron graph

- **Status:** Accepted
- **Date:** 2026-12-03
- **Deciders:** repository maintainer
- **Related:** [ADR-0001](2026-12-02-fork-overlay-web.md),
  [ADR-0002](2026-12-02-nginx-lan-tailscale.md),
  [`docs/specs/web-rich-preview.md`](../../specs/web-rich-preview.md)

## Context

The MVP renders Markdown and frontmatter. The next phase asks for Mermaid
diagrams, wiki/relative links, image/video/audio/HTML previews, PDF/DOCX/XLSX/CSV
viewers, search highlighting, a Markdown editor and an Obsidian-style graph
styled as a neuron network. The operator referenced
[Extend UI](https://www.extend.ai/ui/docs/components) for document components and
[`@uiw/react-md-editor`](https://github.com/uiwjs/react-md-editor) for editing.

Constraints: one Go binary with an embedded SPA, 8 GB unified-memory host,
loopback backend behind nginx, no authentication, upstream CLI pristine, and no
server-side conversion service. The graph must stay responsive on large vaults.

## Decision

### D1 — Stream raw files; sandbox active document types

The Go server streams any confined regular vault file with
`http.ServeContent` (Range/HEAD), content type by extension and an inline
disposition. `X-Frame-Options` is removed only for successful file payloads so
PDF/HTML iframes work. `text/html`, `application/xhtml+xml`, `image/svg+xml` and
any `+xml` type get `Content-Security-Policy: sandbox`; the SPA additionally
uses a sandboxed iframe. Other API responses keep `X-Frame-Options: DENY`.

### D2 — Lightweight client-side viewers, not the full Extend UI stack

Extend UI is a source-install shadcn registry built around EmbedPDF and
`@extend-ai/react-{docx,xlsx,pptx}`. Installing its PDF/DOCX/XLSX viewers would
pull dozens of primitives, a document engine and design-system components that
do not match this app. The viewer categories are implemented with focused
libraries instead:

| Kind | Implementation |
|---|---|
| PDF | native browser viewer in an iframe |
| HTML/SVG/XML | sandboxed iframe / CSP |
| DOCX | `mammoth` + DOMPurify |
| XLSX | `read-excel-file` |
| CSV/TSV | `papaparse` |
| images/video/audio | native `<img>/<video>/<audio>` |
| text/JSON | fetch + `<pre>` |

Extend UI remains a design/feature reference; a future switch is possible behind
the `FileView` boundary if its registry becomes a good fit.

### D3 — Direct atomic note editing, not CLI overwrite

`PUT /note` writes directly in the vault service (confined path, existing `.md`
only, temp file + fsync + rename, original mode). It does **not** call
`notesmd-cli create --overwrite`, because the CLI's `NormalizeContent` unescapes
`\n`, `\t`, `\\`, `\"` and `\'`, corrupting code, LaTeX, regex and Windows paths.
Editing therefore has a 2 MiB cap (body 4 MiB), while create/daily keep the
96 KiB argv cap. The editor is lazy-loaded `@uiw/react-md-editor`, edits the full
raw content (frontmatter included) and skips raw HTML in preview.

### D4 — Graph is a bounded backend scan + client force layout

The backend scans `.md` files under the vault (2 MiB per file), extracts wiki and
Markdown links, resolves them to existing note ids, and caps at 2000 nodes /
5000 links. The UI filters the returned graph client-side (text, folder, tag,
orphans) and paints it with a lazy `react-force-graph-2d` canvas: dark neuron
canvas, glowing soma, synapse edges, directional particles, labels on
hover/selection. Node click opens the note.

### D5 — Lazy-load the heavy surfaces

Mermaid, the editor, the force graph and the document converters are dynamic
imports so the initial note view stays usable on the Jetson. The `FileView`
shell itself is thin and statically imported; its PDF/HTML/media paths are
native and its DOCX/XLSX/CSV converters are lazy chunks.

## Consequences

### Positive

- The binary stays single-artifact; no LibreOffice/PDF conversion daemon.
- Editing is byte-exact and atomic, with a larger cap than CLI writes.
- Active document types cannot execute scripts or frame the API.
- The graph is bounded and filters locally; large vaults degrade explicitly.
- Heavy libraries are split out of the initial bundle.

### Negative / risks

- Client-side DOCX/XLSX fidelity is below a full document engine (layout,
  formulas, charts, embedded fonts). Unsupported features need a download path.
- Parsing arbitrary documents in the browser can be CPU/memory heavy; a 50 MiB
  conversion guard and lazy loading bound it, but a malicious file can still
  stall a tab.
- `X-Frame-Options` removal is scoped to the file handler; a regression there
  would break PDF/HTML previews, while an over-broad sandbox would break images.
- The graph is a best-effort link graph: frontmatter aliases, embeds and
  unresolved links are simplified; caps must be visible to the user.
- Direct editing bypasses the CLI's normalization (intentional) and must keep
  path confinement, atomicity and mode preservation tested as a security
  boundary.
- Mermaid strict mode is trusted for SVG sanitization; a Mermaid vulnerability
  would affect note rendering until upgraded.

## Alternatives considered

| Alternative | Why rejected |
|---|---|
| Install Extend UI PDF/DOCX/XLSX viewers from the registry | Pulls EmbedPDF, `@extend-ai/*`, Glide Data Grid and many shadcn primitives; too heavy for an 8 GB single-binary host and mismatched with the existing UI primitives. |
| Server-side LibreOffice/PDF conversion | A second process/service, high memory, temp-file lifecycle, slower previews and a much larger attack surface. |
| CLI `create --overwrite` for editing | Corrupts literal backslash sequences via `NormalizeContent`; cannot preserve exact content. |
| Canvas graph in a separate service | Another process and data source; the vault scan is simple enough to serve from the API with caps. |
| Render graph with a generic chart library | Lacks the force/particle/zoom behaviour; `react-force-graph-2d` is the focused tool. |

## Documentation consequences

- `docs/specs/web-rich-preview.md` is binding for routes and UI behaviour.
- File/HTML sandboxing, the XFO exception and the 2 MiB edit cap go into the
  security profile.
- New selectors (`markdown-view`, `mermaid`, `file-view`,
  `file-preview`, `graph-view`, ...) go into `docs/testing/`.
- The architecture page gains the file/graph components and the client-side
  viewer boundary.
