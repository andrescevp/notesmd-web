# 3D graph review — resolution

Date: 2026-12-03. Review: [`review.md`](review.md) (approve with comments).

| Finding | Resolution |
|---|---|
| P2-1 No way to force 2D on software WebGL | Persisted `notesmd-graph-mode` 3D/2D toggle (`Use 2D`/`Use 3D`); default 3D when WebGL is available, 2D otherwise. |
| P2-2 A failed 3D chunk/renderer could blank the app | `GraphErrorBoundary` renders the 2D canvas with a `role=alert` notice and Retry 3D; retry creates a fresh lazy component. |
| P3 WebGL probe leaked contexts | Probe releases `WEBGL_lose_context` best effort; tests for missing/throwing extension. |
| P3 Shared glow texture disposed on node rebuild | Per-sprite `CanvasTexture` from a shared 64 px canvas; sparse cap keeps memory bounded; dispose/rebuild test. |
| P3 Dense/visual parity, reduced motion | Dense default nodes/particles off; reduced motion disables particles/camera tweens/shell spin; toggles and fallback tested. |

Validation: 249 Vitest tests (30 files), `qa-full` clean, SwiftShader 3D + forced-2D + chunk-failure browser smoke.
