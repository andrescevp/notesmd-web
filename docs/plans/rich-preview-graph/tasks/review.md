# Final Plan Review: Rich previews, editor and neuron graph

**Plan slug:** `rich-preview-graph`
**Review against:** [`docs/specs/web-rich-preview.md`](../../../specs/web-rich-preview.md),
[`docs/specs/web-mvp.md`](../../../specs/web-mvp.md), [ADR-0003](../../../adrs/2026-12/2026-12-03-rich-preview-graph.md),
and `docs/plans/rich-preview-graph/plan.md` (R1–R4; no `sdd.md` exists, so the
Requirements Snapshot is the fallback contract).
**Scope:** full working tree vs `main` (`ba3708a`): 30 modified files
(+2,569/−198) and 85 untracked files (66 status entries; some are directories)
covering `web/**`, `docs/**`, `web/testdata/assets/**`, `package.json` and
`pnpm-lock.yaml`. All work is uncommitted on `feat/rich-preview-graph`; there is
no commit range yet.
**Packages:** `web/` (Go `internal/vault` + `internal/httpapi`, React `web/ui`) —
affected and reviewed; `cli` (repository root, upstream) — unaffected and
untouched; `docs/`, `AGENTS.md`, `web/README.md` — shared paths reviewed.
**Overall risk:** Low for the implementation; Medium for plan/contract
documentation.
**Verdict:** **Request changes** — there is no code P0/P1, but the plan
`## Execution Record` is still an unfilled template (P1 in this review model),
so the plan cannot be signed off as-is. Once that record and the P2 spec drift
are fixed, the implementation itself is **Approve with comments**.

> The previous Phase 1 review occupied this path. It was preserved verbatim as
> [`review-phase-1.md`](review-phase-1.md) so the final sign-off can use the
> canonical `tasks/review.md` path.

## Validation performed

| Gate | Result |
|---|---|
| `cd web && go test -count=1 ./...` | pass; **130** top-level Go tests (`go test -list`) |
| `cd web/ui && pnpm test` | **166/166** tests, 22 files |
| `make -C web qa` | pass — gofmt, vet, staticcheck, Biome (76 files), `tsc -b`, Vitest |
| `make -C web qa-full` | pass — production build, `govulncheck` “No vulnerabilities”, `osv-scanner` “No issues” |
| `make -C web build` | pass — `web/bin/notesmd-web` (12.5 MB), `--help` works, UI embedded |
| Bundle inspection | entry 576 kB; Mermaid, `NoteEditor` (912 kB), `GraphCanvas` (157 kB), mammoth/papaparse/read-excel-file are async chunks |
| `git diff main --check` | clean; no whitespace errors |
| Secret/private-address scan | no secrets, tokens, private host addresses or real vault content in the diff, fixtures or screenshots |
| Upstream CLI | no modified root CLI file; `qa.sh` “no upstream CLI imports” check passes |

Browser evidence: [`docs/testing/index.md:142-158`](../../../testing/index.md)
documents one Playwright pass and
[`docs/testing/screenshots/2026-12-03/`](../../../testing/screenshots/2026-12-03/)
contains the rich-note (light) and neuron-graph (dark) screenshots. The pass is
credible but thin: there is no console-log artifact and no light/dark pair for
each new view (see P3 evidence note).

## Plan completion status

| Phase | Sub-tasks | Delegated agent | Status |
|---|---|---|---|
| 1 — Backend media/graph APIs | 1.1–1.4 | `dh-software-engineer`, `dh-reviewer` | All Completed |
| 2 — Markdown rendering | 2.1–2.4 | `dh-software-engineer`, `dh-reviewer` | All Completed |
| 3 — Editor/file previews/tree | 3.1–3.4 | `dh-software-engineer`, `dh-reviewer` | All Completed |
| 4 — Neuron graph | 4.1–4.4 | `dh-software-engineer`, `dh-reviewer` | All Completed |
| 5 — Verification/docs | 5.1, 5.2 Completed; **5.3 In Progress (this review)** | `dh-software-engineer`, `dh-documentor`, `dh-final-reviewer` | Phase In Progress |

Per-phase completion: phases 1–4 are complete with no open sub-tasks; phase 5 is
open only at 5.3 (final review). Every `Delegated to agent` value matches the
`## Agent Selection` table. Plan frontmatter still says `status: Pending` and
the execution record is empty (P1).

## Requirements verification

| Requirement | Status | Evidence |
|---|---|---|
| R1 — implement the `web-rich-preview` additions | **PASS** | Tree/file/update/graph/resolve endpoints and all UI surfaces below; contract traced item by item |
| R2 — upstream CLI pristine, no CLI Go imports | **PASS** | `git status` touches only `web/`, `docs/`, `AGENTS.md`; `qa.sh` import assertion |
| R3 — existing `web-mvp` behavior/tests stay green | **PASS** | 130 Go + 166 Vitest, `qa`/`qa-full`; frontmatter, confinement and write guards still covered |
| R4 — no private addresses, credentials or real vault content | **PASS** | Secret/IP scan clean; fixtures are generated samples; screenshots use the fixture vault |

Spec §2 acceptance:

| Contract | Status | Evidence |
|---|---|---|
| §2.1 tree `file` entries, metadata, sort/cap/symlink/dot rules | **PASS** | `web/internal/vault/tree.go:43-110`, `web/internal/httpapi/file_test.go:29-44` |
| §2.2 raw file Range/HEAD, headers, HTML/XHTML/XML/SVG CSP, scoped XFO removal | **PASS** | `web/internal/httpapi/file.go:14-78`, `file_test.go:46-216`; XHTML/XML explicitly covered |
| §2.3 PUT guards, 2 MiB content / 4 MiB body, atomic/byte-exact write | **PASS** | `web/internal/httpapi/update.go:24-46`, `web/internal/vault/note.go:89-187`, `update_test.go:29-226` |
| §2.4 graph 2000/5000 caps, context, title/tags, link resolution | **PASS** | `web/internal/vault/graph.go`, `graph_test.go`, `httpapi/graph_test.go` |
| §2.5 resolve exact/basename/case-insensitive, 400/404 | **PASS** | `web/internal/vault/resolve.go`, `resolve_test.go` |
| §3.1 Mermaid/links/media/HTML sandbox/search highlight | **PASS** | `MarkdownView.tsx`, `MarkdownLink.tsx`, `MarkdownMedia.tsx`, `MermaidDiagram.tsx`, `SearchResults.tsx`, `highlight.ts` |
| §3.2 file viewers, 50 MiB guards, legacy fallback, HEAD metadata | **PASS** | `FileView.tsx`, `previews/*`, `client.ts:148-223`, `file-view-guards.test.tsx` |
| §3.4 lazy editor, 2 MiB, `skipHtml`, save/invalidation/status | **PASS** | `NoteView.tsx:10-13,90-128`, `NoteEditor.tsx`, `hooks.ts:185-203` |
| §3.5 graph filters/search/`#tag`/node list/dense/reduced motion | **PASS** (one P3 edge) | `GraphView.tsx`, `GraphCanvas.tsx`, `graph-filter.ts`, `GraphNodeList.tsx`, `graph-*.test.tsx`; zero-match search edge below |

Spec §5 acceptance:

| Acceptance criterion | Status | Evidence |
|---|---|---|
| Existing API contract/tests stay green | **PASS** | `qa`/`qa-full`; 130 Go and 166 Vitest tests |
| New backend tests: tree, raw file/Range/HTML headers, update, graph, resolve | **PASS** | `file_test.go`, `update_test.go`, `graph_test.go`, `resolve_test.go` |
| Frontend tests: frontmatter, Mermaid/media/links, highlight, editor, file-kind, graph | **PASS** | 22 Vitest files, 166 tests |
| `qa` and `qa-full` green; production build succeeds | **PASS** | Commands above; `make -C web build` binary works |
| Browser pass: rich note, previews, editor, graph, light/dark, no unexpected console errors | **PASS with evidence caveat** | `docs/testing/index.md:142-158`, screenshots; P3 evidence note below |
| No upstream CLI file modified; no private addresses in the public repo | **PASS** | `git status`; secret/IP scan |

The plan itself has no filled per-sub-task acceptance criteria (P3), so the
table above uses the binding spec §5 criteria and the phase-review evidence.

Documented deviations (verified, not silent):

| Deviation | Where documented |
|---|---|
| `.doc`/`.xls` are download-only legacy formats | `docs/specs/web-rich-preview.md:137-138`, `docs/architecture/index.md:305-307`, `web/README.md:104-105` |
| Wiki embeds resolve note-relative; vault-wide `attachments/` needs a resolver | `docs/architecture/index.md:303-304`, evolution note `2026-12-03-rich-preview-graph.md` |
| Graph filters/search are in-memory; no URL state/deep link | `docs/architecture/index.md:308-309` |
| Browser pass used Playwright because Chrome DevTools MCP was unavailable | evolution note, final “Gotchas and decisions” |
| Arbitrary `X-Frame-Options` exception is scoped to the file handler | ADR-0003 D1, `docs/security/security-profile.md` SR-10 |
| `cgr` remains blocked by its SQLite executor | `docs/setup/report.md`, `docs/setup/code-graph.md` |

## Findings

### [P0] Blocking

None.

### [P1] High

- **The plan `## Execution Record` is an unfilled template, so sign-off is not auditable**
  - **Package:** `[workspace]` (`docs/plans`)
  - **Location:** `docs/plans/rich-preview-graph/plan.md:7` (`status: Pending`),
    `:505-508` (Final Integration placeholders), `:510-524` (Execution Record
    placeholders).
  - **Why it matters:** The final-review contract requires a complete execution
    record (status, date, workspace root, repository kind/path, branch, commit
    range, summary, architectural changes, references). Today the record still
    reads `[In progress | Completed | ...]`, `[YYYY-MM-DD]`, `[absolute workspace
    root]`, `[base..head]`, etc. A reader cannot tell what was executed, against
    which base, or whether the record matches the diff; the plan is marked
    `Pending` while phases 1–4 are complete.
  - **Evidence:** `rg -n "Execution status|Commit range|Repository kind"` finds
    only the template. The full work is uncommitted (`main == HEAD == ba3708a`,
    30 modified files + 85 untracked files), so a real record must say so
    explicitly.
  - **Fix:** Before closing 5.3, fill the record — execution status (In progress
    until 5.3 is closed, then Completed), 2026-12-03, workspace root
    `/home/varisnull/workspace/notesmd-web`, repository kind `workspace`,
    repository path `.`, branch `feat/rich-preview-graph`, commit range
    `ba3708a..working tree (uncommitted)` or the eventual commit, summary,
    ADR-0003/spec docs and the final review/evolution references — and change
    frontmatter `status` to match the plan state. Replace the Final Integration
    placeholders with the actual gates.

### [P2] Medium

- **The binding spec still understates the HTML sandbox CSP that fixed the Phase 1 P1**
  - **Package:** `[workspace]` (`docs/specs`)
  - **Location:** `docs/specs/web-rich-preview.md:42` (“For `text/html`,
    `image/svg+xml`”) versus `web/internal/httpapi/file.go:53-62`
    (`documentMediaType` covers XHTML, XML, SVG and every `+xml`),
    `docs/security/security-profile.md:86-89` (SR-10) and ADR-0003 D1.
  - **Why it matters:** The spec is declared “binding for routes and UI
    behaviour” by the ADR, but it lists only two media types. The implementation
    is correctly stricter (and `TestFileSandboxCSP` locks XHTML/XML/SVG), yet a
    future change written against §2.2 could reintroduce the exact P1 that was
    fixed: an `.xhtml`/`.xht` file served without a sandbox and without
    `X-Frame-Options`. This is a security-contract drift, not a wording nit.
  - **Evidence:** `page.xhtml` is served as `application/xhtml+xml` with
    `CSP: sandbox` in `file_test.go:126-164`; the spec never mentions XHTML or
    XML. The security profile and ADR already say “XHTML/XML/SVG/any `+xml`”.
  - **Fix:** Update §2.2 to name `text/html`, `application/xhtml+xml`,
    `image/svg+xml`, `application/xml`/`text/xml` and any `+xml`, and reference
    the CSP test. This also aligns §2.2 with the phase-1 review’s recommended
    resolution.

### [P3] Low

- **A zero-match graph search removes the whole neuron field, contrary to §3.5’s “non-matching nodes remain visible but muted”**
  - **Package:** `web/ui`
  - **Location:** `web/ui/src/components/GraphView.tsx:87-90` (`empty` is true
    when `matchedIds.size === 0`), `:238-255` (empty card replaces the canvas);
    the behaviour is pinned by `web/ui/src/test/graph-view.test.tsx:275-284`.
  - **Why it matters:** A query such as “no such note” swaps the canvas for “No
    notes match these filters”, so the user loses the context of the graph while
    typing. The counts line was fixed to agree with the card, but the underlying
    spec sentence still says non-matching nodes stay visible and dimmed.
  - **Fix:** Keep the field rendered with all non-matching nodes muted and show
    “0 matches” in the counts line, or explicitly document the hide-on-zero
    semantics in §3.5 as a deliberate deviation. The current combination is
    internally consistent but still contradicts the accepted contract.

- **The graph tooltip still sends note titles/names through an HTML sink**
  - **Package:** `web/ui`
  - **Location:** `web/ui/src/components/GraphCanvas.tsx:214-235` — no
    `nodeLabel` prop is passed; `force-graph@1.52.1` defaults `nodeLabel` to
    `"name"` (`node_modules/.pnpm/force-graph@1.52.1/.../force-graph.mjs:878`),
    and `float-tooltip` sanitizes then calls `.html()`.
  - **Why it matters:** The Phase 4 review suggested “omit `nodeLabel`” to avoid
    HTML labels, but omitting the prop does **not** disable the default
    accessor. A title such as `a < b.md` is rendered as HTML and loses the
    `< b` fragment; a title containing `<img src=...>` can trigger a hover-time
    request. DOMPurify prevents script execution, so this is a fidelity/privacy
    edge, not XSS.
  - **Fix:** Pass `nodeLabel={() => ""}` (the canvas already paints the hover
    label), or return a DOM text node, and add an assertion to
    `graph-canvas.test.tsx`.

- **`/resolve` still walks the whole vault for every unique basename target**
  - **Package:** `web` (`internal/vault`), `web/ui`
  - **Location:** `web/internal/vault/resolve.go:34-48` — the exact-path
    short-circuit is in place, but any non-exact target still calls `walkNotes`
    with no cap/cache; `WikiLink.tsx:17` invokes it per `[[...]]` and
    `hooks.ts:129-141` caches each target for the session.
  - **Why it matters:** `[[Alpha]]` (a normal Obsidian basename link) still pays
    one full-vault walk per unique target on first render. A 2,000-note vault
    with dozens of basename links does dozens of full walks on the Orin Nano;
    the Phase 1 P2 was only partially resolved. Exact path links (the common
    `[[Projects/Alpha]]` form) are now cheap.
  - **Fix:** Reuse a short-TTL basename index or bound the fallback at
    `MaxGraphNodes` (404 when exceeded), and add a test for the basename-heavy
    case.

- **`FileView` is still an eager import although ADR-0003 D5 says the file viewer is lazy**
  - **Package:** `web/ui`
  - **Location:** `web/ui/src/App.tsx:12` (static `import { FileView }`),
    `web/ui/src/components/FileView.tsx:7-10` (static preview shells);
    ADR-0003 D5 at `docs/adrs/2026-12/2026-12-03-rich-preview-graph.md:74-77`
    says “the file viewer is [a] dynamic import”.
  - **Why it matters:** The heavy converters are genuinely lazy, but the viewer
    shells ship in the entry chunk, so the ADR and the code disagree. The
    architecture status page already narrows the claim to “Mermaid, the editor,
    the force graph and document converters are lazy” (`docs/architecture/index.md:262`),
    making the ADR the outlier.
  - **Fix:** Either `lazy()`-load `FileView` in `App.tsx` (with a Suspense
    fallback), or amend ADR-0003 D5 to say only the converters are lazy.

- **The plan body is still the planning template**
  - **Package:** `[workspace]` (`docs/plans`)
  - **Location:** `docs/plans/rich-preview-graph/plan.md:101-524` — every
    sub-task’s Objective, Related Requirements, Scope, Instructions, Acceptance
    Criteria, Cautionary Points, Testing Suggestions and Done When are the
    literal `[...]` placeholders; `:505-508` and `:528` are likewise unfilled.
  - **Why it matters:** The spec supplies the real acceptance criteria and the
    four phase reviews supply evidence, so this did not block implementation,
    but the plan itself cannot demonstrate per-sub-task acceptance or serve as a
    handoff record. It is partly the same artifact as the P1 execution record.
  - **Fix:** Before archiving, replace the sub-task placeholders with the actual
    scope/acceptance/validation (or link each to the spec section and phase
    review) and fill Final Integration/Open Questions.

- **Documentation drift in the README, testing selectors and dependency list**
  - **Package:** `[workspace]` (`web/README.md`, `docs/`)
  - **Locations:**
    - `web/README.md:101` — the Notes bullet ends with
      `disabled.- **Files:**` on the same line; the Files bullet is swallowed.
    - `docs/testing/index.md:189-194` — the selector table omits
      `graph-canvas`, `graph-button`, `graph-loading`, `graph-error` and
      `graph-engine-loading`, which are used by the components/tests; line 162’s
      “Final list is filled after the first UI implementation” is stale.
    - `docs/specs/web-rich-preview.md:181-183` — §4 lists `xlsx`, but the
      implementation and §3.2 use `read-excel-file`; §4 should name the actual
      dependency.
    - `docs/specs/web-rich-preview.md:3` — status still says “accepted for the
      next implementation phase” after implementation.
  - **Why it matters:** These are low-risk but they are exactly the docs a
    maintainer will follow next; the README typo visibly breaks the UI section.
  - **Fix:** Split the README bullet, add the missing selectors and remove the
    stale “final list” sentence, replace `xlsx` with `read-excel-file` in §4,
    and update the spec status.

- **Residual test-strength gaps from the phase reviews**
  - **Package:** `web` / `web/ui`
  - **Locations:** `web/ui/src/test/editor.test.tsx` has no 403 or 413 inline
    error case (only a generic 500 and the client cap); no end-to-end
    `NoteView`/App save cycle; `web/internal/vault/graph_test.go` has no
    symlinked-note/dir case; `web/internal/httpapi/update_test.go:29` does not
    assert that the CLI runner was never called; `update_test.go:213` asserts the
    failure status but not that no `.notesmd-web-tmp-*` file remains.
  - **Why it matters:** The implementation is correct today, but these are the
    exact contracts a refactor could silently break; the phase reviews listed
    them as low-severity follow-ups and only part of the list was closed.
  - **Fix:** Add the 403/413 cases, one App-level save assertion, a graph symlink
    case, `len(runner.createCalls) == 0`, and a post-failure leftover check.

- **Low-risk code-hygiene residuals**
  - **Package:** `web` (`internal/vault`), `web/ui`
  - **Locations:**
    - `web/internal/vault/tree.go:51-53` accepts a dot-directory path, so
      `GET /tree?path=.obsidian` can list e.g. `.obsidian/app.json` as a `file`
      entry, while `web/internal/vault/file.go:37-39` and `note.go:107-109`
      refuse those paths. The listing advertises entries that cannot be opened.
    - `web/internal/vault/frontmatter.go:9` still `strings.Split`s the entire
      2 MiB bounded read for every graph node; only the leading frontmatter
      block is needed. This was a Phase 1 P3 performance note.
  - **Why it matters:** Both are low-impact, but they are known residuals and
    neither is listed in the architecture’s open questions/deviations, so they
    are currently silent.
  - **Fix:** Reject dot segments in `Tree` (or deliberately allow them
    everywhere and document it) with a test; parse only the leading block/early
    exit in `parseFrontmatter`.

- **Browser-pass evidence is thinner than the contract describes**
  - **Package:** `[workspace]` (`docs/`)
  - **Location:** `docs/testing/index.md:142-158` and the two files in
    `docs/testing/screenshots/2026-12-03/`.
  - **Why it matters:** The spec asks for a light/dark pass, and the rich-preview
    text claims rich-note, search, HTML sandbox, PDF/DOCX/XLSX/CSV/TXT, editor
    save and graph filters; the repository carries only one light rich-note image
    and one dark graph image, with no console-log artifact and no same-view theme
    pair. The claim is plausible (the Playwright recipe and the expected sandbox
    message are documented), but it is not fully reproducible from the committed
    evidence.
  - **Fix:** Capture the missing light/dark pairs and a short console summary in
    `docs/testing/`, or narrow the pass text to the evidence actually attached.
    This does not affect code readiness.

## Confirmed resolved from the phase reviews

- **Phase 1 P1 — XHTML/XHT sandbox:** `file.go:40-62` maps XHTML explicitly and
  `documentMediaType` covers XHTML/XML/+xml; `file_test.go:126-164` asserts
  HTML, XHTML, XML and SVG, and that txt/bin do not get a CSP.
- **Phase 1 P2 — FIFO open-before-stat:** `file.go:47-76` stats before opening
  and rechecks after; `file_fifo_test.go` proves it returns without blocking.
- **Phase 1 P2 — 5000-link cap/`truncated` semantics:** `graph_test.go:160-210`
  builds a real 5001-edge vault and asserts exactly 5000 unique edges plus
  `Truncated`; node boundary and per-file read cap are covered.
- **Phase 1 P2 — `/resolve` full walks:** exact paths now short-circuit with one
  confined stat (`resolve.go:34-38`); `TestResolveTargetExactSkipsWalk` pins it.
  (Basename fallback remains, see P3.)
- **Phase 1 P3s:** temp-file name no longer embeds the basename (`note.go:157`,
  `write_test.go:135`); package docs say reads + confined updates
  (`vault.go:1-3`); unreadable directories are skipped
  (`graph.go:161-170`); fenced/inline code is stripped from links
  (`links.go:23-125`, `links_test.go`); disposition sanitization, failed-file
  XFO, graph symlink-adjacent cases and the resolve sentinel are largely
  covered (remaining gaps under P3).
- **Phase 2 P2 — Mermaid stray error diagram:** `suppressErrorRendering: true`
  plus defensive temp-container removal (`MermaidDiagram.tsx:18-25,60-76`);
  error fallback uses `role="alert"` and the integration test asserts the
  container is gone.
- **Phase 2 P3 — highlight offset correctness:** regex matching on the original
  string (`highlight.ts:23-49`); tests cover `İ`, regex metacharacters and
  overlap.
- **Phase 3 P2 — text/JSON and linked-file guards:** `CONVERTIBLE_KINDS`
  includes `text`; `fetchFileText`/`fetchFileBytes` check `Content-Length`
  (`client.ts:177-223`); linked files HEAD metadata and the 50 MiB guard are
  covered by `file-view-guards.test.tsx`.
- **Phase 3 P3 — legacy/remount/retry:** `.doc`/`.xls` render download-only
  cards; converted previews are keyed by path and offer Retry
  (`FileView.tsx:135-225`, `previews/*`).
- **Phase 4 P2s:** `#tag` search is normalized (`graph-filter.ts:29-34`);
  create/daily invalidate the graph (`hooks.ts:153-178`); the accessible node
  list is capped at 200 (`GraphNodeList.tsx`); dense paint skips gradients and
  particles; reduced motion and resize refit are implemented; `graph-canvas.test.tsx`
  locks data-copy, fit, particle and reduced-motion behavior.
- **Phase 2 P3 — `dist/.gitkeep`:** restored and the build gate touches it
  (`web/scripts/qa.sh`).

## Package coverage

| Package | Status | Diff reviewed | Gates | Notes |
|---|---|---|---|---|
| `web/` (Go API + UI) | affected | yes — all new/changed Go and TS/TSX files | `qa`, `qa-full`, build | 130 Go / 166 Vitest; no code file > 300 lines (largest 299) |
| `cli` (root, upstream) | unaffected | not reviewed | not run | `git status` shows no upstream file; `qa.sh` no-import check |
| `docs/` + `AGENTS.md` + `web/README.md` | shared | yes | n/a | docs consistency findings above |

No declared package was left without validation; the untouched upstream package
is reported as unaffected, not silently omitted.

## Integration assessment

- Tree `type: "file"` flows into `TreePanel` → `FileView`; `openFilePath` from
  markdown links synthesizes the path-only entry and `FileView` HEADs metadata
  (`App.tsx:110-114`, `FileView.tsx:54-86`).
- `MarkdownView` → wiki/relative links and media → `FileView`/`NoteView`; raw
  HTML stays disabled in notes and in the editor preview.
- Editor `PUT` → invalidation of note/tree/graph → rendered view + notice
  (`NoteView.tsx:90-128`, `hooks.ts:185-203`).
- Graph endpoint shape matches `api/types.ts`; filters/search/node list are
  client-only over the cached response and never mutate it.
- No cross-sub-task integration gap found; the backend/UI contracts agree.
- Regression risk across the full scope: **Low**. The only cross-cutting risk is
  the uncommitted working tree: the final record must pin the eventual commit
  range.

## Release readiness

- Production build: **pass** (`make -C web build`, embedded UI binary).
- Full gate: **pass** (`make -C web qa-full`; govulncheck and osv-scanner clean).
- Browser pass: **documented**, with the evidence caveat in P3.
- Version: no tags exist; `web` is `0.1.0`. A feature release would be a
  **minor** bump to `0.2.0` when the first web tag is cut. No changelog was
  generated in this review.

## Sign-off verdict

**Verdict:** **Request changes** — no product-code P0/P1, and the implementation
is otherwise **Approve with comments**.

**Recommendation:** Fill the plan `## Execution Record`/status and fix the P2
spec §2.2 security-contract drift before closing 5.3; then apply the P3 docs
(README/testing selectors/ADR D5) and the graph zero-match/tooltip and /resolve
performance follow-ups. The code, tests and gates are ready to merge once the
plan record is accurate.
