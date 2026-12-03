# Code Review Summary

**Scope**: Phase 3 — markdown editor, file previews and tree/App integration. Contract: [`docs/specs/web-rich-preview.md`](../../../specs/web-rich-preview.md) §3.2, §3.4; [ADR-0003](../../../adrs/2026-12/2026-12-03-rich-preview-graph.md) D1–D5. Plan sub-tasks 3.1–3.3 (3.4 is this review).
**Packages**: `web/ui` (React/Vite). The Go backend (`web/internal/**`) was reviewed in Phase 1 and is only checked here where the UI depends on it (raw-file headers, `PUT /note`). The graph (`GraphView`, `GraphCanvas`, `lib/graph*`, the Header graph button and App graph state) is **concurrent Phase 4 work and was not reviewed**; App/hooks lines it touches are cited only for the file/editor integration and are **not reported as clean**. Upstream CLI files are untouched.
**Snapshot**: Phase 3 files are stable (last modified 00:31–00:41 CET); `App.tsx`, `Header.tsx` and `api/hooks.ts` were being edited by Phase 4 while this review ran (last read 01:03). Findings cite that snapshot.
**Overall risk**: Low
**Verdict**: Approve with comments — **no P0/P1 findings**.

## Validation

- `cd web/ui && pnpm run qa` at 00:59: biome clean (70 files), `tsc -b` clean, **125/125 tests in 18 files**. Phase 3 subset (editor, file-view, file-kind, table, browsing): **31/31 in 5 files**.
- Production build inspected (emitted 00:59): entry `index-DbPpf7vd.js` 573,574 B; `NoteEditor` 912 KB, mammoth `lib` 307 KB, `papaparse` 18.8 KB and `read-excel-file` 48.7 KB are separate async chunks — the heavy converters/editor are genuinely lazy.
- `FileView` and the preview shells are in the entry bundle (see P3-2); no browser-externalized Node modules in the mammoth chunk.
- No secrets, tokens or credentials added by the Phase 3 files; no upstream CLI file modified (`git status` only shows `web/` + `docs/`).

## Findings

### [P0] Blocking

None.

### [P1] High

None.

### [P2] Medium

- **Text/JSON previews fetch and buffer the whole file; the 50 MiB guard never applies to them**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/FileView.tsx:102-103`, `web/ui/src/components/previews/TextPreview.tsx:6,22,38-40`, `web/ui/src/api/client.ts:147-154`
  - **Why it matters**: `FileView` applies `MAX_CONVERT_BYTES` to `document`, `spreadsheet` and `csv` (lines 84–101) but returns `TextPreview` unconditionally for `text` (`.txt/.log/.json/.yaml/.yml`). `TextPreview` calls `useFileText` → `fetchFileText` → `response.text()`, so the complete file is downloaded and held in the React Query cache; only then is it truncated to 200k chars (`TextPreview.tsx:38-40`), and JSON is `JSON.parse`d and pretty-printed first. A multi-hundred-MB `.log`/`.json` (from the tree or a link) can stall or OOM the tab on the 7.4 GiB unified-memory host; the ADR's "50 MiB conversion guard" does not cover this path because it is not classified as a conversion.
  - **Evidence**: `case "text": return <TextPreview .../>` has no `tooLarge` branch, unlike the three conversion kinds; there is no size check in `fetchFileText`/`fetchFileBytes`.
  - **Fix**: give `text` the same `tooLarge` branch as the other client-parsed kinds, and make `fetchFileText`/`fetchFileBytes` inspect `Content-Length` (set by `http.ServeContent`) and reject above `MAX_CONVERT_BYTES` as a second line of defence. Check the size before `prettyJson`. Add a test with a text/JSON entry above the cap and a `Content-Length`-only case.

- **Files opened from note links lose size/modified and bypass the 50 MiB guard**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/App.tsx:110-114` (`openFilePath`), `web/ui/src/components/FileView.tsx:39-40,113-116`
  - **Why it matters**: a tree entry carries `size`/`modified`, but a markdown link only carries a path, so `openFilePath` synthesizes `{ name, path, type: "file" }`. `FileView`'s guard is `typeof entry.size === "number" && entry.size > MAX_CONVERT_BYTES`, so a linked `.docx/.xlsx/.csv` (and `.log/.json` per the finding above) of any size is fetched and converted, and the header (required by §3.2 to show size and modified) silently omits both. The existing link test only opens a PDF, which is streamed, so nothing exercises this.
  - **Evidence**: `openFilePath` constructs the entry without metadata; the raw endpoint supports `HEAD` and returns `Content-Length`/`Last-Modified`, so the data is available but unused; the tree handler is the only producer of `size`/`modified` (`web/internal/httpapi/handlers.go:136-142`).
  - **Fix**: resolve the metadata for linked files (a `HEAD` on `fileUrl(...)` reading `Content-Length`/`Last-Modified`, or a small stat endpoint), and enforce `MAX_CONVERT_BYTES` in `fetchFileBytes`/`fetchFileText` so no code path can convert an oversized file. Show `—` until the size is known. Add a test that links a `.docx` whose `Content-Length` exceeds 50 MiB and asserts the converter is never called and the download card is shown.

### [P3] Low

- **Legacy `.doc`/`.xls` are classified as convertible, but the chosen converters only read OOXML**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/lib/file-kind.ts:23-24`, `web/ui/src/components/previews/DocumentPreview.tsx:31-45`, `web/ui/src/components/previews/SpreadsheetPreview.tsx:29-40`
  - **Why it matters**: `mammoth` supports `.docx` only and `read-excel-file` supports `.xlsx` only, so selecting a `.doc`/`.xls` always ends in the "Could not preview" card even though §3.2's table lists `docx/doc` and `xlsx/xls`. The header Download link still works, but the card itself offers no download and has no Retry; re-clicking the same tree entry does not rerun the effect (`deps = [vault, path]`), so recovery requires another file or a reload.
  - **Fix**: classify legacy formats as download-only (or try the converter and fall back to `DownloadOnly` with the reason), and add a Retry that bumps an effect key. Pin it with tests for `.doc` and `.xls`.

- **The file-viewer shells are eager despite ADR-0003 D5**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/App.tsx:12` (static `FileView` import), `web/ui/src/components/FileView.tsx:6-9` (static preview imports)
  - **Why it matters**: ADR-0003 D5 says "the file viewer is [a] dynamic import", and the editor and graph follow that pattern, but `FileView` and its previews ship in the entry chunk (verified: the emitted entry contains "No inline preview", "Parsing spreadsheet" and `file-view`). The heavy libraries themselves are correctly split, so the size impact is modest, but the ADR and the code disagree.
  - **Fix**: `const FileView = lazy(() => import("./components/FileView"))` with a Suspense fallback in the main pane, or update ADR-0003 D5 to state that only the converters are lazy.

- **Converted previews paint the previous file for a frame and cannot be retried**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/previews/DocumentPreview.tsx:25-27`, `web/ui/src/components/previews/SpreadsheetPreview.tsx:23-25`, `web/ui/src/components/previews/CsvPreview.tsx:21-23`
  - **Why it matters**: the `setState({ status: "loading" })` reset runs in `useEffect` after paint, so switching from `a.docx` to `b.docx` (same component instance) renders `a`'s sanitized HTML / `a`'s sheet rows under `b`'s header for one frame before the skeleton appears. It also means the error state has no retry (unlike `TextPreview`, which has one) unless the user changes file.
  - **Fix**: key each preview by path (`<DocumentPreview key={entry.path} .../>`) or track the loaded path in state and treat a mismatch as loading; add a retry counter/button.

- **Phase 3 test gaps**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/test/editor.test.tsx`, `web/ui/src/test/file-view.test.tsx`
  - **Why it matters**: the suite is green but does not lock in the riskiest paths:
    - no end-to-end save through `NoteView`/App (editor closes, PUT body, updated note re-renders, `Saved “…”` notice). `editor.test.tsx:56-78` mounts `NoteEditor` directly and `:134-156` only opens the editor.
    - no 403/413 inline-message tests for `saveErrorMessage` (`NoteEditor.tsx:29-40`);
    - the `@uiw/react-md-editor` mock (`editor.test.tsx:21-30`) keeps only `value`/`onChange`, so `previewOptions.skipHtml` is never asserted; removing it would not fail a test;
    - no audio/video rendering, `htm`, text truncation, converter-rejection/error-card or `fetchFileText` error-path tests;
    - no XLSX/CSV over-50 MiB guard case (only `.docx` at `file-view.test.tsx:173`), and no linked-file (no `size`) conversion case.
  - **Fix**: add the end-to-end save + notice test, a 403 and a 413 test, capture `previewOptions` in the mock (or run one test against the real module) and assert raw HTML is not rendered as markup, and add the preview/error/size cases above.

## Verified as correct (no finding)

- **Editor gating and flow**: Edit appears only for a `.md` note when `writeEnabled` (`NoteView.tsx:61,68-78`; `writeEnabled` comes from `/api/health` and fails closed on errors); `@uiw/react-md-editor` is a `React.lazy` import (`NoteView.tsx:10-13`) and ships as its own 912 KB chunk + CSS; the full raw note (frontmatter included) seeds the draft (`NoteView.tsx:95`, `NoteEditor.tsx:45`); Save sends `PUT /api/vaults/{vault}/note` with `Content-Type` and `X-NotesMD-Web` (`client.ts:135-145`); success invalidates the note, all tree folders and the graph (`hooks.ts:191-198`), closes the editor and shows the App notice (`NoteView.tsx:97-100`, `App.tsx:252`); failures stay inline and keep the draft (`NoteEditor.tsx:55-61,90-94`); the client cap is byte-accurate UTF-8 (`TextEncoder`, 2 MiB = 2,097,152) with the 413/403 mapping; light/dark follows `data-color-mode`; `key={notePath}` on `NoteView` (`App.tsx:246`) prevents draft/selection bleed between notes; Cancel unmounts the draft, and reopening seeds from the current note.
- **Editor preview and raw HTML**: `previewOptions={{ skipHtml: true }}` (`NoteEditor.tsx:71`). With `@uiw/react-markdown-preview` 5.2.1 this omits `rehype-raw`, and ReactMarkdown's `skipHtml` handling converts raw nodes to text, so `<script>`/event-handler markup is inert (it is displayed escaped rather than omitted — the library inverts the flag internally). React 19 also neutralizes `javascript:` URLs. No `dangerouslySetInnerHTML` in the editor.
- **FileView URL and kinds**: `fileUrl` is `URLSearchParams`-encoded (`client.ts:100-104`; tests assert `assets%2Fchart.png`); image/video/audio are native `<img>/<video controls>/<audio controls>` with labels; PDF is a titled iframe relying on the backend's scoped `X-Frame-Options` removal (`web/internal/httpapi/file.go:27-36`, verified); HTML uses `sandbox=""` (no scripts, opaque origin), backed by the server's `Content-Security-Policy: sandbox`; extension dispatch matches §3.2 including `htm`, `tsv` and the media lists.
- **Conversions and no raw HTML injection**: DOCX goes through lazy `mammoth` → `DOMPurify.sanitize(..., { USE_PROFILES: { html: true } })` before the single `dangerouslySetInnerHTML` (`DocumentPreview.tsx:31-37,62-69`); a probe confirms DOMPurify 3.5 strips `<style>`, `javascript:` hrefs and event handlers under that profile. XLSX uses lazy `read-excel-file/universal`; its `readXlsxFile(ArrayBuffer)` returns `Sheet[]` (verified against the installed typings/implementation), the selector lists all sheets and defaults to the first, and `capTable` bounds rendering to 200 rows × 40 columns with accurate truncation notices (`lib/table.ts`, `DataTable.tsx`, `DataTable` renders React nodes, never HTML). CSV uses lazy `papaparse` with `skipEmptyLines`, surfaces parse errors and renders through the same React table. Text/JSON is a `<pre>` with JSON pretty-printing and a 200k-char notice. Cells, paths and names are React text nodes.
- **Size guard where it applies**: `MAX_CONVERT_BYTES = 50 MiB` is enforced for `document`, `spreadsheet` and `csv` from tree metadata, with a download card that explains the limit (`FileView.tsx:39-40,84-101`). The `DownloadOnly` card and the header Download link cover unsupported files and large conversions.
- **Tree/App integration**: tree file entries are clickable, distinct from notes and carry an active highlight (`TreePanel.tsx:61-82`, `aria-current="page"`); search, file and note state are mutually exclusive (`App.tsx:92-126,233-253`: `search > fileEntry > notePath`, each `open*` clears the others); markdown links to non-`.md` files route to `FileView` via `onOpenFile` (`App.tsx:110-114`; `file-view.test.tsx:224-254`), while `.md` links still open notes; switching from a file back to a note unmounts `FileView` and clears the file highlight (`file-view.test.tsx:191-222`). Breadcrumb and folder navigation are unchanged.
- **Loading/error states and accessibility**: previews render `LoadingState`/`StateMessage`; iframes have titles, media have `aria-label`s, the table has an `aria-label`, the sheet selector is label-associated, and the editor textarea is labelled. Download links carry `rel="noreferrer noopener"` when opening a new tab.
- **Hygiene**: every new/changed Phase 3 file is well under the 300-line rule (largest scoped: `FileView` 148, `NoteEditor` 97, `file-view.test` 255); no secrets in the added code; no upstream CLI change.

## Suggested Next Steps

- [ ] Guard `text`/JSON previews and enforce `MAX_CONVERT_BYTES` in `fetchFileText`/`fetchFileBytes` (P2-1).
- [ ] Resolve size/modified for linked files so the §3.2 header is complete and the 50 MiB guard cannot be bypassed (P2-2).
- [ ] Decide `.doc`/`.xls` behaviour: download-only or documented limitation, plus retry/fallback (P3-1).
- [ ] Either lazy-load `FileView` or correct ADR-0003 D5 (P3-2).
- [ ] Key converted previews by path and add the end-to-end save/403/413/preview-option/size tests (P3-3, P3-4).
- [ ] Re-run `cd web/ui && pnpm run qa` after the concurrent Phase 4 edits settle.
