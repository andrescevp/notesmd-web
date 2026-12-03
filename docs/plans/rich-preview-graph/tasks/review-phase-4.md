# Code Review Summary

**Scope**: Phase 4 — neuron graph view. Contract: [`docs/specs/web-rich-preview.md`](../../../specs/web-rich-preview.md) §3.5 and [ADR-0003](../../../adrs/2026-12/2026-12-03-rich-preview-graph.md) D4/D5. Plan sub-tasks 4.1–4.3 (4.4 is this review).
**Packages**: `web/ui` (React/Vite): `components/GraphView.tsx`, `components/GraphCanvas.tsx`, `lib/graph-filter.ts` (+ test), the Header/App graph toggle, `api/{types,client,hooks}` graph surface, `test/graph-view.test.tsx`, `test/graph-toggle.test.tsx`. The Go backend is Phase 1 work and is not reviewed; the graph HTTP shape is only checked against the UI types. Phase 5 files are out of scope. Upstream CLI files untouched.
**Snapshot**: working tree at 2026-12-03 01:45 CET (uncommitted phase work). `dist/` was being rebuilt by another process; the bundle checks below use an independent build into `/tmp/opencode/dist-review`.
**Overall risk**: Low — the data-integrity, lazy-loading and click-navigation invariants hold; residual risk is large-graph rendering cost, keyboard access and a few cache/label edges.
**Verdict**: Approve with comments — **no P0/P1 findings**.

## Validation

- `cd web/ui && pnpm run qa` (01:40): biome 72 files clean, `tsc -b` clean, **139/139 tests in 20 files**.
- Graph subset: `graph-filter.test.ts` + `graph-view.test.tsx` + `graph-toggle.test.tsx` → **27/27 in 3 files**.
- Independent production build (`vite build --outDir /tmp/opencode/dist-review`): entry `index-BTQ1guoM.js` 575.90 kB (gzip 175.72 kB); `GraphView-DxqkoKi_.js` 7.24 kB; `GraphCanvas-BCRENIIS.js` 157.96 kB (gzip 52.63 kB). The entry chunk contains **no** `GraphCanvas`/`force-graph` literal and references `GraphView` only through one dynamic import; `index.html` has no graph `modulepreload` — D5 holds for the graph.
- No new secrets/tokens in the phase diff; no `dangerouslySetInnerHTML` or raw HTML sink in the graph files.

## Verified in scope

- **Query cache is not mutated.** `GraphCanvas` passes fresh shallow copies of every node and link to the engine (`GraphCanvas.tsx:113-119`); `react-force-graph` then adds `x/y/vx/index/__indexColor` and rewires `link.source/target` on those copies only. `filterGraph` returns references but never writes, `nodeDegree` reads the untouched `links` prop, and `endpointId` (`:58-63`) tolerates endpoints before *and* after the library rewires them to node objects.
- **Filters.** Folder/tag prune nodes, links are induced on the surviving node set (`graph-filter.ts:73-98`), orphan degree is computed before the orphans-only prune, and search is highlight-only on the canvas (`GraphView.tsx:44-63,236-239`). Counts, matched count and `truncated` notice render as designed.
- **Canvas.** Radius is `3 + min(6, 1.7·√degree)` → 3…9, no NaN/negative for any degree ≥ 0; halo/soma/label are guarded by `scale`; `nodePointerAreaPaint` matches the soma; the `role="img"` label carries node/link counts; the hovered node gets a canvas label (a `selected` ring is also implemented, though a click navigates away and unmounts the view before it can show).
- **Fit.** `zoomToFit` on a one-node graph would compute an unbounded scale (verified in `force-graph@1.52.1`: bbox is the node radius only, ratio clamped at 1e12, then `maxZoom`), so the explicit `nodes.length <= 2` branch (`GraphCanvas.tsx:241-255`) is the right guard, and the `fittedRef` keyed on the `nodes` array gives one fit per dataset while drag-induced engine stops keep the user's transform.
- **ResizeObserver** is feature-guarded and disconnected on unmount (`GraphCanvas.tsx:91-109`); no module-scope `window`/`document` access in either graph module.
- **Toggle/App.** Button disabled without a vault, `aria-pressed`, `aria-label` swap, and every transition (`selectVault`, `openNote`, `openFileEntry`, `submitSearch`) returns the pane to a defined state; a node click opens the note.
- **XSS check.** Titles reach the DOM as React text, canvas `fillText`, and the library tooltip. `react-force-graph-2d@1.29.3` → `force-graph@1.52.1` → `float-tooltip@1.8.1` runs `DOMPurify.sanitize` before `.html()` (confirmed: the emitted `GraphCanvas` chunk imports `purify.es` and calls `sanitize` twice). No script execution; see the last [P3] item for the remaining text-fidelity nuance.

## Findings

### [P0] Blocking

None.

### [P1] High

None.

### [P2] Medium

- **The search box advertises `#tag`, but a `#tag` query matches nothing and blanks the graph**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphView.tsx:111` (placeholder `"Title, path or #tag"`), `web/ui/src/lib/graph-filter.ts:29-31,43-50`
  - **Why it matters**: the haystack is built from raw tag values (`["project"]`) and the needle is only lowercased/trimmed, never stripped of a leading `#` — while the Tag select renders its options as `#demo`/`#project`. Typing exactly what the UI suggests yields zero matches, `matchedIds.size === 0`, and the whole canvas is replaced by “No notes match these filters”.
  - **Evidence**: direct call against the module: `matchesQuery(node, "template") === true`, `matchesQuery(node, "#template") === false`, `filterGraph(g, {query:"#template"}).nodes.length === 0`. No test covers `#`-prefixed search (`graph-filter.test.ts:72-87` uses bare words).
  - **Fix**: strip one leading `#` in `normalizeQuery` (or add the `#`-prefixed form to the haystack), then add a `query: "#demo"` case to the filter matrix. Optionally have the tag select set the query to the bare tag.

- **Creating a note/daily note leaves an open graph stale until a manual refresh**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/api/hooks.ts:144-159` (`useCreateNote`), `:161-176` (`useDailyNote`); contrast `:191-199` (`useUpdateNote`)
  - **Why it matters**: both create mutations invalidate only `["tree", vault]`. `useGraph` caches for `staleTime: 60_000` and the client disables focus refetch, so a graph already on screen never refetches after a create, and one opened within a minute serves the pre-create scan. The new note (and any links it adds) is missing even though the editor-save path deliberately invalidates the graph.
  - **Evidence**: `onSuccess` bodies only call `invalidateQueries({ queryKey: ["tree", vault] })`; `queryKeys.graph(vault)` exists and is invalidated only by `useUpdateNote`.
  - **Fix**: add `void queryClient.invalidateQueries({ queryKey: queryKeys.graph(vault) })` to both create handlers, and assert it in an integration test (create → graph open → refetch/new node).

- **Graph nodes are pointer-only: no keyboard or assistive-technology path to open a note**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphCanvas.tsx:257-289`
  - **Why it matters**: navigation from the graph exists only through `onNodeClick` on a canvas that has no tab stop and no per-node focusable target; the wrapper is `role="img"`, so assistive technology gets exactly the counts label, not the node/link structure. Hover-only labels are equally unreachable. Keyboard users must abandon the graph and use the tree, and the link structure itself is never exposed.
  - **Evidence**: no `tabIndex`, `onKeyDown`, hidden node list or `aria-describedby` anywhere in `GraphView`/`GraphCanvas`; the instructions paragraph (`GraphView.tsx:173`) is visual text only.
  - **Fix**: render a visually hidden (or collapsible “Notes in this view”) list of buttons for `visible.nodes` — label = title, click = `onOpenNode(node.path)` — and link it with `aria-describedby`; alternatively make the canvas focusable and cycle nodes with arrow keys/Enter. Add a keyboard test.

- **Large-graph paint cost: per-frame gradients/shadows, and the particle gate ignores node count**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphCanvas.tsx:113-124,140-155,279`
  - **Why it matters**: `paintNode` allocates a `createRadialGradient` and sets `shadowBlur = 16` for every node on every frame, while `linkDirectionalParticles` keeps the animation loop running continuously whenever `links.length <= 800` — independent of the 2000-node server cap. A vault at the cap with few links (a common shape: many orphans) repaints ~2000 gradients plus ~2000 blurred fills at 60 fps on the 7.4 GiB Jetson, undermining the plan/ADR premise that the graph stays responsive on large vaults; `cooldownTicks` stops only the simulation, not particle animation.
  - **Evidence**: `const particles = links.length <= 800 ? 1 : 0` has no `nodes.length` term; the glow/shadow block is unconditional; force-graph redraws each frame while photons move.
  - **Fix**: gate the halo/shadow on node count (e.g. skip above ~400–500 nodes) and cache one offscreen glow sprite per palette colour (`drawImage`) instead of a gradient per node; include `nodes.length` in the particle gate; keep labels for hover only. Verify on a 2000-node fixture in the Phase 5 browser pass.

- **`GraphCanvas` has no unit coverage and the “never mutate the query cache” contract is not locked**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/test/graph-view.test.tsx:22-33`, `web/ui/src/test/graph-toggle.test.tsx:26-37` (both replace the canvas with a DOM probe); no `GraphCanvas` test exists
  - **Why it matters**: the riskiest invariants of the phase would not fail if broken — deleting the copy block (`GraphCanvas.tsx:113-119`) leaves 139/139 green, and the 1–2-node fit, particle threshold and pointer area are untested. A future refactor could hand the engine the cached objects and silently corrupt the React Query cache after a drag/filter.
  - **Evidence**: the only graph tests mock `../components/GraphCanvas`; `graph-toggle` and `graph-view` assert the props the view passes, not what the engine does with them.
  - **Fix**: extract pure helpers (`nodeRadius`, particle gate, `endpointId`, `nodeColor`) to a small lib with unit tests, and add one `GraphCanvas` test with `vi.mock("react-force-graph-2d")` that captures props and asserts: the input `nodes`/`links` objects are unchanged after mount (no `x/y/__indexColor`, endpoints still strings); a 1-node dataset calls `centerAt`/`zoom` instead of `zoomToFit`; the particle accessor returns `0` above the threshold and only for matching links.

### [P3] Low

- **The counts line can contradict the pane, and a zero-match search hides the whole field**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphView.tsx:66-68,79-90`
  - **Why it matters**: §3.5 says non-matching nodes remain visible but muted; with 1+ matches every node stays, with 0 matches the canvas disappears, and the toolbar simultaneously reads “Showing 4 of 4 notes · 3 links … 0 matches for “x”” above “No notes match these filters”. The same line keeps “Building the vault graph…” while the error card is shown. The zero-match behaviour is deliberate and tested (`graph-view.test.tsx:210-218`), but it is a small spec/UI inconsistency.
  - **Fix**: pick one semantics and make the counts line agree (keep the muted field and show “0 matches”, or hide/soften the “Showing …” text when the empty card is displayed), and derive the counts text from `isError`/`isPending` rather than from `visible` alone.

- **`prefers-reduced-motion` is ignored by the graph**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphCanvas.tsx:124,241-255`; `web/ui/src/index.css:109-114` only disables CSS animations
  - **Why it matters**: the particle field animates indefinitely and the fit uses 300/500 ms camera transitions regardless of the OS preference; the rest of the app already honours it.
  - **Fix**: read `matchMedia("(prefers-reduced-motion: reduce)")` once (state + listener) and use `particles = 0` plus zero-duration `centerAt`/`zoom`/`zoomToFit`.

- **No refit when the container resizes**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphCanvas.tsx:91-109,241-255`
  - **Why it matters**: width/height updates resize the canvas but keep the old transform; after opening the sidebar or resizing the window the layout centre moves and part of the graph can sit outside the viewport until the next dataset change or engine stop.
  - **Fix**: after a size change (debounced), call `zoomToFit(0)` when the delta is significant, keeping the dataset guard.

- **“Back to note view” returns to search results or a file preview, not a note**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/Header.tsx:64`, `web/ui/src/App.tsx:171`
  - **Why it matters**: toggling only flips `view`; the pane renders the retained `search`/`fileEntry`/`notePath` branch, so the accessible name can be wrong (a screen reader hears “Back to note view” and lands on a file or a search page).
  - **Fix**: label it “Close graph” / “Back to content”, or remember the previous view kind for the label.

- **A folder/tag filter can survive its option and leave a blank control**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphView.tsx:40-41,122-153`
  - **Why it matters**: `select` is controlled by `folder`/`tag`; if a graph refetch (rename/delete in another editor) removes that value, no `<option>` matches — React renders a blank select and the graph stays empty until the user finds Reset.
  - **Fix**: reset `folder`/`tag` to `ALL` when the selected value is no longer in `folders`/`tags` (guard during render or in an effect), with a test that rerenders with a shrunken graph.

- **“Orphans only” counts orphans of the current view, not of the vault**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/lib/graph-filter.ts:65-72,80-82`; `web/ui/src/components/GraphView.tsx:162`
  - **Why it matters**: the definition is intentional and documented in code, but the visible label says “Orphans only”/“N orphans”; with a folder filter a well-connected note becomes an “orphan” because its neighbours were pruned, which can read as a vault statement.
  - **Fix**: label it “Orphans in view” or add one clause to the help/legend text; keep the current computation.

- **Tooltip labels are rendered as (sanitized) HTML rather than literal text**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphCanvas.tsx:273`
  - **Why it matters**: `nodeLabel` is a string handed to `float-tooltip@1.8.1`, which runs `DOMPurify.sanitize` and then `.html()`. No script execution (verified above), but a filename/title such as `a < b.md` loses the `< b` fragment in the hover tooltip, and an `<img>` in a title would issue a network request on hover.
  - **Fix**: omit `nodeLabel` (the canvas already draws the hover label) or return a DOM node built with `textContent`.

## Suggested Next Steps

- [ ] Address the five P2 items (tag search, create/daily graph invalidation, keyboard access, large-graph paint budget, canvas tests); none blocks the phase by itself, but P2-1/P2-2 are user-visible.
- [ ] Decide the zero-match search semantics and make counts/canvas agree.
- [ ] Add the `#tag` search case, an invalidate-on-create assertion and a `GraphCanvas` prop test to Vitest.
- [ ] Carry the reduced-motion and resize-refit items into the Phase 5 browser/QA pass if they are deferred.
- [ ] Re-run `pnpm run qa` and the production build after fixes; re-check the entry chunk still has no graph engine.
