# Code Review — Phase 2 (3D radiography brain graph)

**Scope**: Sub-tasks 2.1/2.2 — `GraphCanvas3D.tsx`, `lib/{brain-scene,neuron-sprite,webgl,graph-hooks}.ts`,
`GraphView.tsx`/`GraphCanvas.tsx` changes, `index.css` radiography overlay, and the Phase 2 tests.
URL routing (Phase 1), Go backend and other phases were not reviewed.
**Packages**: `web/ui`
**Overall risk**: Medium (no blocking defect; two robustness/usability risks worth tracking)
**Verdict**: Approve with comments

## Verification performed

| Check | Result |
|---|---|
| `cd web/ui && pnpm run qa` | biome 91 files clean, `tsc -b` clean, **28 files / 233 tests passed** |
| `pnpm run build` | initial `index-*.js` 615.69 kB (gzip 189.19), `GraphCanvas3D-*.js` 1,388.35 kB (gzip 360.88) |
| Initial-bundle isolation | no `WebGLRenderer`/`three` markers in `index-*`, `lib-*`, `GraphCanvas-*`, `graph-hooks-*`; the 3D chunk is referenced only from the lazy `GraphView-*` chunk |
| Raycast interception | `3d-force-graph` calls `renderObjs.objects([forceGraph])`, so the shell added to `scene()` is not a hover/click target |
| Tooltip/HTML sink | `nodeLabel={() => ""}` → `tooltipContent` returns `''` → no content is injected |
| Secrets/URLs | no credentials, private addresses or external URLs in the added code |

Checklist mapping: mode selection/fallback (**pass**), shell geometry/add/dispose/scale/rotation/resize (**pass**),
sprites/dim/dense/disposal (**pass**), camera fit 1–2 nodes/zoomToFit/click/labels off/aria + node list (**pass**),
filters/search/#tag/counts/truncated/empty parity (**pass**, shared `GraphView` path), 2000-node cap
(**pass**, server `MaxGraphNodes`), source <300 lines (**pass**; `GraphView.tsx` 295, `GraphCanvas3D.tsx` 264),
reduced motion + overlay `pointer-events: none` (**pass**).

## Findings

### [P0] Blocking

None.

### [P1] High

None.

### [P2] Medium

- **No way to opt out of 3D when WebGL exists but is slow (software rendering)**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphView.tsx:42`, `web/ui/src/components/GraphView.tsx:214-219`
  - **Why it matters**: the engine choice is availability-only. A client that exposes WebGL through a
    software/ANGLE/llvmpipe path (likely for the Jetson/Selkies browser the plan wants the app usable on)
    gets the 1.39 MB engine and a permanently animated scene with no fallback, while the badge only shows
    "3D radiography". Plan R3/risks call out Jetson GPU cost; the current escape hatch is "WebGL absent".
  - **Evidence**: `const [threeD] = useState(() => supportsWebGL())` and the badge are the only decision
    points; no prop, persisted preference or URL flag reaches `GraphCanvas3D`.
  - **Fix**: persist a 2D/3D preference (localStorage or `?engine=2d`) and render a small toggle next to the
    badge; optionally default to 2D when `WEBGL_debug_renderer_info` reports a software renderer. Measure the
    real frame rate in the Phase 3 browser pass before deciding the default.

- **No runtime fallback or error boundary around the 3D engine**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphView.tsx:276-289`
  - **Why it matters**: the 2D canvas is only selected by the probe. If the 1.39 MB chunk fails to load
    (stale `index.html` after a deploy, flaky request) or three throws while creating the renderer/context,
    `React.lazy` rejects during render and there is no error boundary anywhere in the tree, so the whole app
    unmounts to a blank page rather than degrading to the 2D canvas.
  - **Evidence**: `rg "ErrorBoundary|getDerivedStateFromError" web/ui/src` returns nothing; the probe result is
    frozen at mount, so a probe success does not guarantee a usable renderer.
  - **Fix**: wrap the engine in a minimal error boundary (or a `try/catch` render guard) whose fallback is
    `GraphCanvas`; this also covers context loss. Note the same gap already exists for the other lazy views,
    but this phase adds the largest chunk and a WebGL runtime.

### [P3] Low

- **Probe creates a WebGL context per mount and never releases it**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/lib/webgl.ts:14-19`, `web/ui/src/components/GraphView.tsx:42`
  - **Why it matters**: `useState(() => supportsWebGL())` runs during render and is re-executed on every
    graph visit (twice in dev StrictMode). Browsers cap live contexts; accumulated probe contexts can force
    the oldest context to be lost and add GPU-init jank to the first graph render.
  - **Fix**: memoize the probe at module scope (one result per page) and call
    `getExtension("WEBGL_lose_context")?.loseContext()` on the probe canvas before discarding it.

- **Shared glow texture is disposed by the engine on every node rebuild**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/lib/neuron-sprite.ts:13,43-46`, `web/ui/src/components/GraphCanvas3D.tsx:194-203`
  - **Why it matters**: any search keystroke changes `matchedIds` → `neuronObject` identity changes →
    `three-forcegraph` clears the node mapper and `materialDispose` calls `material.map.dispose()` on the
    module-cached `CanvasTexture`. Rendering still works because three re-uploads a fresh GL texture, but the
    cache holds a disposed texture and pays a create/upload per rebuild (also the shared `Sprite` geometry is
    disposed and re-uploaded). This is fragile across three upgrades.
  - **Fix**: make the cache disposal-aware (`texture.addEventListener("dispose", () => { glowTexture = null })`
    and rebuild on next access), or debounce/update sprite opacity imperatively to avoid full rebuilds.

- **Dense/sparse node size discontinuity**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphCanvas3D.tsx:205-208`, `web/ui/src/lib/neuron-sprite.ts:69`
  - **Why it matters**: `nodeVal = nodeRadius³` makes the default sphere radius `nodeRelSize × nodeRadius`
    (4×), while the sprite's half-width is 2.1×. Crossing the 600-node threshold snaps neuron size ~2×,
    reading as a glitch when a filter changes density.
  - **Fix**: use `nodeVal` that yields the same visual radius (`(nodeRadius * 2.1 / 4)³`) or scale the sprite
    to match the dense path.

- **Resize/refit observer duplicated between both canvases**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphCanvas3D.tsx:155-192` (mirror of `GraphCanvas.tsx:90-127`)
  - **Why it matters**: identical `ResizeObserver` + debounce + refit logic and duplicated
    `RESIZE_REFIT_*` constants; a fix in one engine will drift from the other.
  - **Fix**: extract a `usePaneSize(onSignificantResize)` hook into `lib/` and use it in both canvases.

- **Unbounded continuous render loop and cylinder links at the cap**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/components/GraphCanvas3D.tsx:250-255`
  - **Why it matters**: `three-render-objects` renders every frame for as long as the route is open, and
    `linkWidth={1}` turns every link into a cylinder mesh. At the 2000-node server cap that is ~4000 draw
    calls/frame even in `dense` mode (where sprites/particles are already disabled).
  - **Fix**: nothing in app code stops the library loop, but in `dense` mode pass `linkWidth={0}` (plain lines)
    and verify frame rate on the Jetson/Selkies client during the Phase 3 browser pass; document the finding.

- **Test gaps around lifecycle and fallbacks**
  - **Package**: `web/ui`
  - **Location**: `web/ui/src/test/graph-canvas-3d.test.tsx:209-274`
  - **Why it matters**: shell add/unmount-dispose, fit, click, sprites, dim, dense, particles and reduced
    motion are covered, but the spin `cancelAnimationFrame` on unmount, the resize refit path, the shell
    scale on a filtered subset and the null-texture fallback (`getGlowTexture` returning null) are untested.
    The disposal test also never exercises `shell.parent?.remove(shell)` because the mock's `parent` is null.
  - **Fix**: add a fake-timer test for the debounced refit, an unmount assertion for the rAF cancellation,
    and a `getContext` failure case that still renders a sprite.

## Notes (not findings)

- `docs/specs/web-rich-preview.md:168-178` still describes the 2D canvas and hover/selected labels; the 3D
  view intentionally disables labels/tooltips. Update the contract in Phase 3.2 rather than changing the code.
- `GraphView.tsx` is 295 lines, at the <300 limit; the next addition to this view will need a refactor
  (e.g., extract the filter bar).

## Suggested Next Steps

- [ ] No P0/P1 fixes required before Phase 2 sign-off.
- [ ] Decide on the 2D/3D preference and runtime error boundary before the Phase 3 browser pass.
- [ ] Measure 3D frame rate on the Jetson/Selkies client at the dense threshold and at the 2000-node cap.
- [ ] Re-run `pnpm run qa` after any follow-up change.
