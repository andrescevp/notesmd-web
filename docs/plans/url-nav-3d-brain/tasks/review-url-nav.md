# URL navigation review — resolution

Date: 2026-12-03. Scope: Phase 1 (`url-nav-3d-brain`).

Verdict: no P0/P1. The P2 findings were fixed before sign-off:

| Finding | Resolution |
|---|---|
| P2-1 Root had two URLs (`/v/:vault` and `/browse`) and Root added a dead entry | `browseUrl(vault, "")` canonicalizes to `vaultUrl`; Root is a no-op at root; tests updated. |
| P2-2 Redirect test could not detect a push/repeated replace | `LocationProbe` exposes `useNavigationType` + location-change count; root/unknown-vault redirects assert `REPLACE`, one change; note/file/search deep links preserve sub-routes. |
| P2-3 Closing the graph pushed a new entry | Graph close restores the last non-graph location with `replace`; Back no longer reopens the graph; test added. |
| P2-4 Dead history entries | `go()` skips identical `pathname+search`; same search/folder tests added. |
| P3 Header label / page clamp / comments | Header says “Close graph view”; page clamped to 10000; non-canonical/unknown-route and per-mount last-location comments added. |

Validation: 208 Vitest tests at Phase 1 close; final suite 249 after 3D.
