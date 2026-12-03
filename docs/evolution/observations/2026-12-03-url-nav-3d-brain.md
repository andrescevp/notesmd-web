# 2026-12-03 13:55 — URL navigation and 3D radiography brain

## URL navigation

- React Router 7 (`react-router-dom@7.18.7`); `lib/routes.ts` parses/builds
  canonical URLs:
  `/v/:vault`, `/browse/<path>`, `/note/<path>`, `/file/<path>`,
  `/search?q=&page=`, `/graph`.
- `AppShell` derives vault/folder/note/file/search/graph from the URL; transient
  UI (dialog, sidebar, notice, search draft) is local.
- One `replace` for `/`/unknown vault preserves deep-link sub-routes; root is
  `/v/:vault` (never `/browse`); graph close restores the covered view with a
  `replace`; identical navigation is a no-op.
- 208 URL tests before the 3D phase; final suite 249 tests.

## 3D radiography brain

- Lazy `react-force-graph-3d` + `three`; `GraphCanvas3D` (1.39 MB lazy chunk)
  with neuron sprites (per-sprite texture, degree size, folder/tag color),
  synapse links/particles and a procedural translucent brain shell (two
  hemispheres + cerebellum + seeded point cloud).
- Persisted `notesmd-graph-mode` 3D/2D toggle; default 3D when WebGL exists;
  `GraphErrorBoundary` falls back to the 2D canvas with Retry 3D if the chunk or
  renderer fails. WebGL probe releases its context; sprites own their textures;
  reduced motion disables particles/camera tweens/shell spin.
- Filters/search/`#tag`/node list/counts/truncated are shared with the 2D
  canvas.

## Verified

- `make -C web qa-full` green: 249 Vitest / 30 files, 130 Go, no vulnerabilities.
- Playwright + SwiftShader (`--use-gl=angle --use-angle=swiftshader
  --enable-unsafe-swiftshader`): root redirect, note/file/folder/search/graph
  URLs, Back/Forward, graph close replace (Back does not reopen graph), direct
  deep link, 3D WebGL canvas, 3D/2D toggle, no unexpected console errors.
- Screenshot: `docs/testing/screenshots/2026-12-03/graph-3d.png`.

## Gotchas

- The browser must pass WebGL; the deployed client uses hardware GL. Headless
  SwiftShader needs the flags above and a long cooldown; the 2D toggle is the
  escape hatch on software rendering.
- The 3D chunk is large by design; it is lazy and absent from the note bundle.
- Graph state (folder/tag/search filters) is not URL-encoded yet; only the graph
  route is.
- Tree-opened files synthesize a route entry and HEAD metadata; direct deep
  links depend on the Go SPA fallback.
