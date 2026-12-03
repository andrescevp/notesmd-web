# Architecture decision records

| Date | ADR | Status |
|---|---|---|
| 2026-12-02 | [ADR-0001 — Web overlay on a pristine notesmd-cli fork](2026-12/2026-12-02-fork-overlay-web.md) | Accepted |
| 2026-12-02 | [ADR-0002 — Expose notesmd-web through nginx on LAN and Tailscale](2026-12/2026-12-02-nginx-lan-tailscale.md) | Accepted |
| 2026-12-03 | [ADR-0003 — Rich previews, direct note editing and the neuron graph](2026-12/2026-12-03-rich-preview-graph.md) | Accepted |
| 2026-12-03 | [ADR-0004 — URL-driven navigation and 3D radiography brain graph](2026-12/2026-12-03-url-nav-3d-brain.md) | Accepted |

An ADR is required for any decision that changes the repository boundary, the
integration mechanism, the security model (bind address, write flag, guards) or
the HTTP contract. Add it under `docs/adrs/<YYYY-MM>/` and link it here.
