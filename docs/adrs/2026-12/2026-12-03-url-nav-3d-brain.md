# ADR-0004 — URL-driven navigation and 3D radiography brain graph

- **Status:** Accepted
- **Date:** 2026-12-03
- **Deciders:** repository maintainer
- **Related:** [ADR-0003](2026-12-03-rich-preview-graph.md),
  [`docs/plans/url-nav-3d-brain`](../../plans/url-nav-3d-brain/plan.md)

## Context

The SPA kept navigation in component state, so browser back/forward, direct
links and reloads lost the current vault/note/file/folder/search/graph. The
graph was a 2D canvas; the operator wants a 3D radiography-brain aesthetic where
each node reads as a neuron.

## Decision

### D1 — The URL is the navigation source of truth

React Router 7 (`react-router-dom` 7.18.x) drives one `AppShell`. Canonical
routes:

```
/v/:vault
/v/:vault/browse/<path>
/v/:vault/note/<path>
/v/:vault/file/<path>
/v/:vault/search?q=<query>&page=<n>
/v/:vault/graph
```

Each path segment is `encodeURIComponent`-encoded and decoded exactly once.
`lib/routes.ts` owns the parser and builders; no component keeps a duplicate
current-vault/folder/note/file/search state.

- `/` and unknown vaults perform **one** `replace` to the default vault,
  preserving any note/file/search sub-route.
- A missing/unknown vault never pushes a history entry; the back button keeps
  the user's real history.
- Root is canonical as `/v/:vault` (never `/browse`).
- Graph open pushes; closing it restores the last non-graph location with a
  `replace`, so Back does not reopen the graph.
- Identical navigations are no-ops.

The Go SPA fallback already serves `index.html` for `/v/...`, so direct links
survive reloads behind nginx/Vite.

### D2 — 3D radiography brain, with a 2D fallback

The graph uses lazy `react-force-graph-3d` + `three`:
dark `#02040a` canvas, additive neuron sprites (glow texture, degree size,
folder/tag color), synapse links/directional particles, and a procedural
translucent brain shell (two hemispheres + cerebellum + seeded point cloud)
added to the Three.js scene. Slow yaw is disabled by reduced motion. Dense
graphs skip the shell sprites/particles budget.

- `supportsWebGL()` selects 3D by default; a persisted 3D/2D toggle allows
  forcing the 2D canvas on software rendering (Jetson/Selkies).
- An error boundary falls back to 2D if the 1.39 MB 3D chunk or renderer fails;
  it never blanks the app.
- Filters/search (`#tag`), counts, truncated notice, accessible node list and
  node-click navigation are shared by both renderers.

## Consequences

### Positive

- Back/forward, reload and shared links restore the exact view; deep links work.
- No duplicated navigation state; tests can assert URLs.
- The 3D brain is a distinctive, readable neuron map; 2D is a safe fallback.
- Three.js/force-3d stay in a lazy chunk outside the note bundle.

### Negative / risks

- URL encoding/decoding is a boundary with edge cases (spaces, `#`, `?`, `%`,
  dot segments); parser/builder round-trip tests are required.
- Redirect logic must stay one-replace to avoid history loops.
- 3D is GPU/memory heavy on the 8 GB Jetson; WebGL/SwiftShader may be slow or
  unavailable, hence the toggle/fallback and caps.
- File entries built from a route have no tree metadata, so FileView HEADs the
  raw endpoint (one extra request).
- The graph's last-non-graph location is per mount, not per history entry.
- 3D visuals are an aesthetic approximation, not an anatomical model.

## Alternatives considered

| Alternative | Why rejected |
|---|---|
| Hash routing (`#/...`) | Works without server fallback, but ugly/less shareable; Go already serves SPA fallback. |
| Query-only state (`?vault=&path=`) | Harder to model nested paths/back semantics; routes are clearer. |
| Keep state and sync manually with `pushState` | Duplicated state and popstate bugs; React Router is standard. |
| Keep the 2D canvas | User explicitly asked for 3D radiography; 2D remains fallback. |
| Full anatomical GLTF brain | Large asset/licensing/weight; a procedural shell conveys the aesthetic with no binary asset. |
