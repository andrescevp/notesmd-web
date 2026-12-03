# Code Review Summary

**Scope**: Phase 2 — shared `MarkdownView` (Mermaid, wiki/markdown links, images/video/audio), search-result highlighting and their tests. Contract: [`docs/specs/web-rich-preview.md`](../../../specs/web-rich-preview.md) §3.1, §3.3; plan Phase 2 (sub-tasks 2.1–2.2).
**Packages**: `web/ui`. The Go package `web/`, the editor/file viewer and the graph (Phases 3–4) were **not reviewed**; concurrent Phase 3 edits touching shared files (`MarkdownView`/`MarkdownLink` gained optional `onOpenFile`, `api/*` gained editor/file helpers) are out of scope and are **not** reported as clean. Upstream CLI files are untouched.
**Snapshot**: findings cite the working tree as of 2026-12-03 00:33 CET, while Phase 3 work was landing in the same files.
**Overall risk**: Low
**Verdict**: Approve with comments — **no P0/P1 findings**.

## Validation

- `cd web/ui && pnpm run qa` at 00:29: biome clean (49 files), `tsc -b` clean, **57/57 tests in 10 files** — the Phase 2 gate (frontmatter suite included).
- Re-checked on the current, concurrently edited tree: scoped biome clean; `tsc -b` clean; Phase 2 tests 44/44; full suite 85/85 (14 files, includes Phase 3 tests). One intermediate run failed 2 Phase 3 tests while that work was mid-edit; the re-run is green — not a Phase 2 regression.
- Production build to a temp dir: `mermaid` is emitted as dynamic chunks, not in the entry bundle (entry 549,971 B at HEAD → 559,950 B now). No bundle regression; lazy import verified in the emitted chunk.
- No secrets, tokens or credentials in the diff.

## Findings

### [P0] Blocking

None.

### [P1] High

None.

### [P2] Medium

- **A failed Mermaid diagram leaves a second, visible error diagram in `document.body`**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/MermaidDiagram.tsx:43-56`
  - **Why it matters**: `initialize` does not set `suppressErrorRendering` (Mermaid default: `false`). In Mermaid 11.17.2 a parse error throws *before* `removeTempElements()` (dependency source `mermaid.core.mjs:1370-1373`), and a draw error redraws into the temp element and then rethrows (same file, `:1316-1322`). The temp `<div id="d<renderId>">` (containing a full-width `<svg>` error graphic) therefore stays attached to `document.body`. Our `catch` renders the in-note fallback, so a note with a typo shows **two** error graphics: the intended fallback plus a second full-width one below the app. Nothing removes the stray node; it survives SPA note navigation and one accumulates per failing diagram until reload. It also defeats the "clean fallback" intent of the error branch.
  - **Evidence**: reproduction with the installed Mermaid 11.17.2 + jsdom:
    `await mermaid.render("mmm-r1-1", "graph TD\n  A-->")` throws `Parse error on line 3`, then `document.getElementById("dmmm-r1-1")` exists with an `<svg width="100%">` and `document.body.children.length === 2`; with `suppressErrorRendering: true` the body is empty. The current test mocks `mermaid.render` to always succeed, so it cannot catch this.
  - **Fix**: add `suppressErrorRendering: true` to the `initialize` call (it is in Mermaid's `secure` key list, so a note's `%%{init}%%` cannot turn it off), and defensively remove `document.getElementById("d" + renderId)` in the `catch` and in the effect cleanup. Add a test where `mermaid.render` rejects and assert (a) the fallback code + message render and (b) no `div[id^="d"]` remains in `document.body`.

### [P3] Low

- **Case-insensitive highlighting mis-highlights text whose lowercase form changes length**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/lib/highlight.ts:13-29`
  - **Why it matters**: matching is done on `text.toLowerCase()` and the resulting indices are sliced out of the original string. `"İ".toLowerCase()` is two code units, so every offset after a dotted capital İ is shifted and the wrong characters are wrapped (or an empty `<mark>` is produced). This breaks §3.3 "highlight every case-insensitive query match" for Turkish/Azerbaijani content.
  - **Evidence**: `splitHighlight("İstanbul", "stan")` marks `"tanb"`; `splitHighlight("İa a", "a")` marks `" "` and `""`. The concatenated text is unchanged, so the defect is wrong highlighting, not data loss.
  - **Fix**: match on the original string with a case-insensitive regex built from an escaped query (`new RegExp(escapeRegExp(query.trim()), "gi")`, using `match.index` and `match[0].length`), or keep `indexOf` and map haystack indices back to source indices. Add unit cases for `İ` and for regex metacharacters (`a.b`, `(`, `[`).

- **Mermaid error state is not announced to assistive technology**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/MermaidDiagram.tsx:70-82`
  - **Why it matters**: the loading state is a `role="status"` live region, but on failure it is replaced by a plain `<p>`. A screen-reader user hears "Rendering diagram…" and then gets no error announcement (the fallback `<pre>` and message mount silently).
  - **Fix**: put `role="alert"` on the error `<p>` (or keep a single `role="status"` region and swap only its text).

- **Phase 2 edge paths are untested**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/test/markdown.test.tsx:80-206`, `web/ui/src/lib/remark-wiki.ts:33-65`
  - **Why it matters**: the suite is green but does not lock in the riskiest paths:
    - Mermaid failure fallback (this would have caught the P2 above);
    - the wiki transformer in isolation: several links in one text node, `[[...]]` inside a **fenced code block** (the integration test only covers inline code), `[[T#h]]` display/heading, and `![[image.png]]` (only video/audio/note embeds are asserted);
    - the render-level `Unsafe link` / `Unsafe media path` fallbacks for a traversal target such as `../../Inbox.md` (only `joinVaultPath` is unit-tested).
  - **Fix**: add a rejected-render Mermaid test; add casing to `markdown.test.tsx` for a fenced `[[x]]` block and an image embed; add one unsafe-link/media case asserting the span and the absence of an `href`/`src`.

- **`![[asset]]` resolves against the note folder while `[[note]]` resolves vault-wide**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/MarkdownMedia.tsx:29-32`, pinned by `web/ui/src/test/markdown.test.tsx:148-154`
  - **Why it matters**: wiki *notes* go through `/resolve` (exact path, then unique basename, vault-wide), but wiki *assets* use `resolveRelativePath(notePath, target)`. With the common Obsidian layout (top-level `attachments/`, bare `![[diagram.png]]` from `Projects/Note.md`) the SPA requests `Projects/diagram.png`, gets 404 and shows the alt text, while the markdown equivalent works. §3.1 does not pin asset resolution, and the test currently encodes note-relative behavior, so this is a decision/consistency issue rather than a regression.
  - **Fix**: decide and document it. For Obsidian compatibility, add confined asset resolution (a `/resolve-file` sibling of `/resolve`, or note-relative first with a vault-wide basename fallback); otherwise state the note-relative rule in §3.1 and add a bare-filename test so the behavior is intentional and locked.

- **Tracked `web/ui/dist/.gitkeep` is deleted in the working tree**
  - **Package**: `web/ui`
  - **Location**: `web/ui/dist/.gitkeep`
  - **Why it matters**: the build gate (`vite build` with `emptyOutDir`) removes the placeholder; it was already restored twice (`f9112bd`, `1f7c376`). Committing the current tree drops the placeholder that keeps the embed directory present in a clean checkout.
  - **Fix**: `git checkout -- web/ui/dist/.gitkeep` before committing, or recreate it from the build script (`postbuild`) so `qa-full` cannot regress it again.

## Verified as correct (no finding)

- **Mermaid**: lazy `import("mermaid")` (present in the emitted entry as a dynamic chunk; entry growth is unrelated), `securityLevel: "strict"` plus `startOnLoad: false`, theme from `useIsDarkMode` (MutationObserver on `<html class>`), cancellation guard and remount behavior, ordinary fences keep `<pre><code>`, error fallback renders the source + message. Strict mode sanitises the serialized SVG with DOMPurify before our `innerHTML` (`mermaid.core.mjs:1360`), and `securityLevel`/`maxTextSize`/`maxEdges`/`suppressErrorRendering` are `secure` keys that note directives cannot override. A note-supplied `themeCSS` is namespaced under the diagram id by Mermaid's `compileCSS`, so it cannot inject global page CSS.
- **Wiki links**: `[[T]]`, `[[T|alias]]`, `[[T#h]]`, `![[asset]]`, `.md` suffix stripping, multi-`|` alias, empty/alias-only/heading-only rejection; `code`, `inlineCode`, `html`, `link`, `image` nodes are opaque, so fenced/inline code is not rewritten; unresolved targets render a non-focusable muted span with a title and never navigate; labels are React text nodes (no XSS).
- **Paths/media**: traversal returns `null` and renders "Unsafe ..." text; leading `/` is vault-absolute; percent-decoding happens before normalisation and fragment stripping before decoding (an encoded `%23` survives); backslashes normalise; `/file?path=` is `URLSearchParams`-encoded; `data:`/`blob:` are allowed only for `src`; absolute URLs pass through; image/video/audio dispatch and `controls`/`aria-label` are correct; relative `.md` links navigate through the SPA; non-md links use `onOpenFile` when present and `rel="noreferrer noopener"` otherwise.
- **HTML safety**: no `rehype-raw`, raw HTML stays inert (integration test asserts no `<script>`/`onerror` execution path), external links carry `noreferrer noopener`.
- **Highlight**: `indexOf` matching means no regex-escaping hazard; no `dangerouslySetInnerHTML`; query is trimmed; empty/blank query renders one plain segment; marks are flat (no nesting) with unique offset keys; file names and snippets both highlighted.
- **Accessibility/typing**: `WikiLink` has a busy state and a title hint, media have labels/captions suppression, `figure`/`figcaption` present; `tsc -b` clean; no console errors in the suite.

## Suggested Next Steps

- [ ] Fix the Mermaid `suppressErrorRendering`/stray-node P2 and add the rejecting-render test.
- [ ] Harden `splitHighlight` against length-changing case mappings and add `İ`/regex-metacharacter cases.
- [ ] Add the missing transformer/fallback tests and decide the wiki-asset resolution semantics.
- [ ] Restore `web/ui/dist/.gitkeep` before committing.
- [ ] Re-run `cd web/ui && pnpm run qa` once the concurrent Phase 3 edits settle.
