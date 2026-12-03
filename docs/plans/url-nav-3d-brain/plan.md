---
title: "URL navigation and 3D radiography brain graph"
slug: "url-nav-3d-brain"
description: "URL navigation and 3D radiography brain graph"
created: 2026-12-03
updated: 2026-12-03
status: Completed
active: false
tags: [plan]
project: "url-nav-3d-brain"
---

# Plan: URL navigation and 3D radiography brain graph

## Objective

Make every web-app navigation URL-addressable with working back/forward (vault, folder, note, file, search, graph), then replace the 2D graph with a 3D radiography-brain neuron view while keeping the app usable on the Jetson.

## Requirements Snapshot

- **R1:** Every navigation (vault, folder, note, file, search, graph) is represented in the URL; browser back/forward and direct links restore the same view.
- **R2:** Existing editor/viewer/graph features and 249 Vitest tests stay green; no upstream CLI changes.
- **R3:** The graph becomes a lazy 3D radiography-brain view with neuron nodes, keeping filters/search/node list and a fallback when WebGL is unavailable.
- **R4:** No private addresses/secrets in the public repo; files <300 lines.

## Scope

- URL router and route builders; AppShell state moved to URL; component callbacks; tests.
- Lazy 3D force graph + brain shell/neuron sprites/synapses; filters/search parity; 2D fallback.
- QA/browser back-forward pass, docs, ADR, deployment.

## Workspace Impact

- **Workspace root:** `/home/varisnull/workspace/notesmd-web`
- **Affected package:** `web/ui` (plus docs); Go API unchanged.
- **Shared paths:** `web/ui/package.json`, `web/ui/pnpm-lock.yaml`, `docs/`.

## Assumptions and Constraints

- React Router 7 (`react-router-dom` 7.18.x) and `react-force-graph-3d`/`three` are lazy/browser-only.
- Go already serves the SPA fallback for unknown paths; nginx passes them through.
- File paths are vault-relative; each segment is percent-encoded in the URL.
- WebGL may be unavailable in headless/old clients; keep the 2D canvas fallback.

## Risks and Areas Requiring Care

- Redirect loops when the URL has no/unknown vault; use one replace effect.
- Encoding/decoding paths with spaces/slashes; never double-decode.
- Back/forward must not duplicate history entries on initial default redirect.
- 3D graph memory/GPU on Jetson; lazy chunk, cap, and fallback.
- Keep all existing selectors/tests stable.

## Core concepts

- **Route model:** `parseRoute(pathname, search)` returns `{vault, kind, path, query, page}`; builders
  produce the same canonical URLs. The URL is the single source of truth for navigation.
- **AppShell:** derives vault/folder/note/file/search/graph from the route; local state is limited
  to transient UI (dialog, sidebar, notice, input draft).
- **3D brain:** force-graph in 3D with additive neuron sprites and a subtle procedural brain shell;
  filters/search/node list remain unchanged.

## Visual Context

The 3D graph is the visual change: dark radiography canvas, transparent brain shell, glowing
neuron somas and synapse links. The 2D canvas remains the WebGL fallback.

## Research

Optional `dh-research` notes that back this plan (single registry:
`docs/research/`); write `None — no research consulted` when none apply, or
link notes as `../../research/<topic>.md`.

- None — no research consulted.

## Agent Selection

| Role | Selected agent | Why | Fallback |
|---|---|---|---|
| Implementation | `dh-software-engineer` | React routing and Three.js work | `general` |
| Review | `dh-reviewer` | Scoped phase review | `general` |
| Docs/browser evidence | `dh-documentor` | Testing/evolution docs | `general` |
| Final sign-off | `dh-final-reviewer` | Full diff acceptance | `general` |

> Every sub-task's `Delegated to agent` must match an agent in this table; keep the table before `## Phases`.

## Phases

### Phase 1: URL-driven navigation

- **Status:** Completed
- **Parallelizable:** no
- **Depends on:** None

#### Sub-Task 1.1: Add route model/builders and URL parser with encoded vault/paths

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** None
- **Files/Scope:** web/ui/src/lib/, web/ui/src/api/
- **Isolation:** shared
- **Objective:** [What this sub-task should accomplish]
- **Related Requirements:** [Requirement IDs]
- **Dependencies and Preconditions:** [Prerequisites]
- **In Scope for This Sub-Task:** [Concrete work]
- **Out of Scope for This Sub-Task:** [Nearby work excluded]
- **Instructions:** [Specific actions]
- **Acceptance Criteria:** [How to know it is done]
- **Cautionary Points (Risks & Edge Cases):** [Where to be careful]
- **Implementation Suggestions:** [Practical guidance]
- **Testing Suggestions:** [Validation commands or checks]
- **Done When:** [Observable completion conditions]

#### Sub-Task 1.2: Refactor AppShell and all navigation callbacks to react-router URLs

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 1.1
- **Files/Scope:** web/ui/src/App.tsx, web/ui/src/components/, web/ui/src/test/, web/ui/package.json
- **Isolation:** shared
- **Objective:** [What this sub-task should accomplish]
- **Related Requirements:** [Requirement IDs]
- **Dependencies and Preconditions:** [Prerequisites]
- **In Scope for This Sub-Task:** [Concrete work]
- **Out of Scope for This Sub-Task:** [Nearby work excluded]
- **Instructions:** [Specific actions]
- **Acceptance Criteria:** [How to know it is done]
- **Cautionary Points (Risks & Edge Cases):** [Where to be careful]
- **Implementation Suggestions:** [Practical guidance]
- **Testing Suggestions:** [Validation commands or checks]
- **Done When:** [Observable completion conditions]

#### Sub-Task 1.3: Back/forward, direct-link and component navigation tests

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 1.2
- **Files/Scope:** web/ui/src/test/, web/ui/src/lib/
- **Isolation:** shared
- **Objective:** [What this sub-task should accomplish]
- **Related Requirements:** [Requirement IDs]
- **Dependencies and Preconditions:** [Prerequisites]
- **In Scope for This Sub-Task:** [Concrete work]
- **Out of Scope for This Sub-Task:** [Nearby work excluded]
- **Instructions:** [Specific actions]
- **Acceptance Criteria:** [How to know it is done]
- **Cautionary Points (Risks & Edge Cases):** [Where to be careful]
- **Implementation Suggestions:** [Practical guidance]
- **Testing Suggestions:** [Validation commands or checks]
- **Done When:** [Observable completion conditions]

#### Sub-Task 1.4: Review URL navigation phase

- **Status:** Completed
- **Delegated to agent:** dh-reviewer
- **Parallelizable:** no
- **Depends on:** 1.1, 1.2, 1.3
- **Files/Scope:** web/ui/src/
- **Isolation:** shared
- **Objective:** [What this sub-task should accomplish]
- **Related Requirements:** [Requirement IDs]
- **Dependencies and Preconditions:** [Prerequisites]
- **In Scope for This Sub-Task:** [Concrete work]
- **Out of Scope for This Sub-Task:** [Nearby work excluded]
- **Instructions:** [Specific actions]
- **Acceptance Criteria:** [How to know it is done]
- **Cautionary Points (Risks & Edge Cases):** [Where to be careful]
- **Implementation Suggestions:** [Practical guidance]
- **Testing Suggestions:** [Validation commands or checks]
- **Done When:** [Observable completion conditions]

### Phase 2: 3D radiography brain graph

- **Status:** Completed
- **Parallelizable:** no
- **Depends on:** None

#### Sub-Task 2.1: 3D force graph with neuron sprites/synapses and brain shell

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 1.4
- **Files/Scope:** web/ui/src/components/Graph*, web/ui/src/lib/graph*, web/ui/package.json
- **Isolation:** shared
- **Objective:** [What this sub-task should accomplish]
- **Related Requirements:** [Requirement IDs]
- **Dependencies and Preconditions:** [Prerequisites]
- **In Scope for This Sub-Task:** [Concrete work]
- **Out of Scope for This Sub-Task:** [Nearby work excluded]
- **Instructions:** [Specific actions]
- **Acceptance Criteria:** [How to know it is done]
- **Cautionary Points (Risks & Edge Cases):** [Where to be careful]
- **Implementation Suggestions:** [Practical guidance]
- **Testing Suggestions:** [Validation commands or checks]
- **Done When:** [Observable completion conditions]

#### Sub-Task 2.2: Radiography/neuron visual polish, filters/search parity and 2D fallback

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 2.1
- **Files/Scope:** web/ui/src/components/Graph*, web/ui/src/lib/graph*, web/ui/src/index.css
- **Isolation:** shared
- **Objective:** [What this sub-task should accomplish]
- **Related Requirements:** [Requirement IDs]
- **Dependencies and Preconditions:** [Prerequisites]
- **In Scope for This Sub-Task:** [Concrete work]
- **Out of Scope for This Sub-Task:** [Nearby work excluded]
- **Instructions:** [Specific actions]
- **Acceptance Criteria:** [How to know it is done]
- **Cautionary Points (Risks & Edge Cases):** [Where to be careful]
- **Implementation Suggestions:** [Practical guidance]
- **Testing Suggestions:** [Validation commands or checks]
- **Done When:** [Observable completion conditions]

#### Sub-Task 2.3: Review 3D graph phase

- **Status:** Completed
- **Delegated to agent:** dh-reviewer
- **Parallelizable:** no
- **Depends on:** 2.1, 2.2
- **Files/Scope:** web/ui/src/
- **Isolation:** shared
- **Objective:** [What this sub-task should accomplish]
- **Related Requirements:** [Requirement IDs]
- **Dependencies and Preconditions:** [Prerequisites]
- **In Scope for This Sub-Task:** [Concrete work]
- **Out of Scope for This Sub-Task:** [Nearby work excluded]
- **Instructions:** [Specific actions]
- **Acceptance Criteria:** [How to know it is done]
- **Cautionary Points (Risks & Edge Cases):** [Where to be careful]
- **Implementation Suggestions:** [Practical guidance]
- **Testing Suggestions:** [Validation commands or checks]
- **Done When:** [Observable completion conditions]

### Phase 3: Verification, docs and deployment

- **Status:** Completed
- **Parallelizable:** no
- **Depends on:** None

#### Sub-Task 3.1: QA gates + Playwright back/forward and 3D graph pass

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** None
- **Files/Scope:** web/
- **Isolation:** shared
- **Objective:** [What this sub-task should accomplish]
- **Related Requirements:** [Requirement IDs]
- **Dependencies and Preconditions:** [Prerequisites]
- **In Scope for This Sub-Task:** [Concrete work]
- **Out of Scope for This Sub-Task:** [Nearby work excluded]
- **Instructions:** [Specific actions]
- **Acceptance Criteria:** [How to know it is done]
- **Cautionary Points (Risks & Edge Cases):** [Where to be careful]
- **Implementation Suggestions:** [Practical guidance]
- **Testing Suggestions:** [Validation commands or checks]
- **Done When:** [Observable completion conditions]

#### Sub-Task 3.2: Update architecture/testing/evolution/plan docs

- **Status:** Completed
- **Delegated to agent:** dh-documentor
- **Parallelizable:** no
- **Depends on:** 3.1
- **Files/Scope:** docs/
- **Isolation:** shared
- **Objective:** [What this sub-task should accomplish]
- **Related Requirements:** [Requirement IDs]
- **Dependencies and Preconditions:** [Prerequisites]
- **In Scope for This Sub-Task:** [Concrete work]
- **Out of Scope for This Sub-Task:** [Nearby work excluded]
- **Instructions:** [Specific actions]
- **Acceptance Criteria:** [How to know it is done]
- **Cautionary Points (Risks & Edge Cases):** [Where to be careful]
- **Implementation Suggestions:** [Practical guidance]
- **Testing Suggestions:** [Validation commands or checks]
- **Done When:** [Observable completion conditions]

#### Sub-Task 3.3: Final review and sign-off

- **Status:** Completed
- **Delegated to agent:** dh-final-reviewer
- **Parallelizable:** no
- **Depends on:** 3.1, 3.2
- **Files/Scope:** web/, docs/
- **Isolation:** shared
- **Objective:** [What this sub-task should accomplish]
- **Related Requirements:** [Requirement IDs]
- **Dependencies and Preconditions:** [Prerequisites]
- **In Scope for This Sub-Task:** [Concrete work]
- **Out of Scope for This Sub-Task:** [Nearby work excluded]
- **Instructions:** [Specific actions]
- **Acceptance Criteria:** [How to know it is done]
- **Cautionary Points (Risks & Edge Cases):** [Where to be careful]
- **Implementation Suggestions:** [Practical guidance]
- **Testing Suggestions:** [Validation commands or checks]
- **Done When:** [Observable completion conditions]

## Final Integration & Verification

- **System-Wide Test:** `make -C web qa-full` green (249 Vitest/30 files, 130 Go,
  `govulncheck`/`osv-scanner` clean); Playwright + SwiftShader pass covering URL
  redirects, note/file/folder/search/graph URLs, Back/Forward, graph-close replace,
  direct deep link and 3D/2D toggle.
- **Completion Checklist:** canonical URLs/deep links, one replace for missing/unknown
  vault, graph error boundary/toggle, no upstream changes, no private IPs, docs/ADR/test
  evidence updated.

## Execution Record

- **Execution status:** Completed
- **Executed at:** 2026-12-03
- **Workspace root:** `/home/varisnull/workspace/notesmd-web`
- **Repository kind:** workspace (single repository; nested Go module + pnpm package)
- **Repository path:** `.`
- **Branch / worktree:** `feat/url-nav-3d-brain` (merged to `main` after verification)
- **Commit range:** `da81536..e436e13`
- **Plan path:** docs/plans/url-nav-3d-brain/plan.md
- **Mirrored plan path:** none
- **Summary:**
  - URL navigation: React Router 7, canonical `/v/:vault` routes for folder/note/file/
    search/graph, one replace for missing/unknown vault, Back/Forward and direct links;
    graph close replaces the detour; identical navigation is a no-op.
  - 3D graph: lazy `react-force-graph-3d` + `three`, procedural radiography brain shell,
    neuron sprites/synapses/particles, persisted 3D/2D toggle, error-boundary fallback,
    context release and per-sprite textures; 249 Vitest tests.
- **Architectural changes:** ADR-0004; React Router URL model; 3D renderer with 2D fallback.
- **References:** [`tasks/review-url-nav.md`](tasks/review-url-nav.md),
  [`tasks/review.md`](tasks/review.md), [`tasks/review-3d-resolution.md`](tasks/review-3d-resolution.md),
  [`docs/evolution/observations/2026-12-03-url-nav-3d-brain.md`](../../evolution/observations/2026-12-03-url-nav-3d-brain.md),
  [`docs/adrs/2026-12/2026-12-03-url-nav-3d-brain.md`](../../adrs/2026-12/2026-12-03-url-nav-3d-brain.md).

## Open Questions

- Graph filter values (folder/tag/search) are not encoded in the URL; only the graph route
  is. Deep-linking a filtered graph is a follow-up.
- Software WebGL/SwiftShader can be slow on the Jetson; the persisted 2D toggle is the
  escape hatch.
- Clicking a folder intentionally shows the folder browse view and closes the open note
  (URL is the source of truth); confirm this UX in future feedback.
- The 3D chunk is ~1.39 MB by design (Three.js), lazy-only.

