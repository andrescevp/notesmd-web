---
title: "Rich previews, editor and neuron graph"
slug: "rich-preview-graph"
description: "Rich previews, editor and neuron graph"
created: 2026-12-02
updated: 2026-12-03
status: Completed
active: false
tags: [plan]
project: "rich-preview-graph"
---

# Plan: Rich previews, editor and neuron graph

## Objective

Implement the rich document/media viewer, markdown editor, search highlighting and an Obsidian-style neuron graph with filters, following docs/specs/web-rich-preview.md while keeping the upstream CLI pristine.

## Requirements Snapshot

- **R1:** Implement the additions in [`docs/specs/web-rich-preview.md`](../../specs/web-rich-preview.md): file tree/streaming, note update, graph, resolve; Mermaid, links, media/HTML previews, search highlight, editor and neuron graph.
- **R2:** The upstream CLI tree stays byte-for-byte pristine; the web module does not import CLI Go packages.
- **R3:** Every existing `web-mvp` behavior and test stays green; no regression to frontmatter, path confinement or write guards.
- **R4:** No private addresses, credentials or real vault content in the public repository.

## Scope

- **Backend:** tree `file` entries; raw file streaming with Range/CSP; `PUT /note`; graph scan and wiki target resolve; tests.
- **UI:** shared markdown renderer (Mermaid, wiki/relative links, images/video/audio, HTML); search highlighting; markdown editor; file viewers for PDF/DOCX/XLSX/CSV/media/text; neuron graph with filters/search.
- **Quality:** Vitest/Go tests, `qa`/`qa-full`, real browser pass, screenshots, contract/architecture/testing/evolution docs.

## Workspace Impact

- **Workspace root:** `/home/varisnull/workspace/notesmd-web`
- **Affected packages:** `web/` (Go API + React UI)
- **Shared paths:** `web/ui/package.json`, `web/ui/pnpm-lock.yaml`, `docs/`, `AGENTS.md` only if conventions change.

| Package | Stack | Test | Build | Docs | Version policy |
|---|---|---|---|---|---|
| web | Go + React/Vite/Tailwind | `make -C web test` | `make -C web build` | `docs/` | independent |

## Assumptions and Constraints

- `notesmd-cli` v0.3.9 is the tested baseline; create/daily keep the 96 KiB argv cap, while note editing uses a direct atomic write with a 2 MiB cap to preserve content byte-for-byte.
- Viewers run client-side. Extend UI is a source-install shadcn registry; this phase uses native/lightweight equivalents (native PDF iframe, `mammoth`, `xlsx`, `papaparse`) instead of the heavy EmbedPDF stack, keeping the single binary practical.
- No server-side document conversion, no new persistent state, no authentication changes.
- HTML/SVG content is previewed only in sandboxed frames; markdown raw HTML stays disabled.

## Risks and Areas Requiring Care

- **XSS via HTML/SVG/DOCX/XLSX:** sandbox + CSP + DOMPurify; never inject raw markdown HTML.
- **Frame headers:** the global `X-Frame-Options: DENY` must be removed only for raw file responses so PDF/HTML previews work; keep it on the API.
- **Large vaults:** graph caps (2000 nodes/5000 links), per-file 2 MiB reads, request context; no full-vault loading into memory beyond the cap.
- **Bundle size:** lazy-load Mermaid, the editor, the force graph and document converters; keep the initial bundle reasonable.
- **Media seeking:** use `http.ServeContent` and avoid buffering large files.
- **Editing safety:** overwrite only an existing note, preserve frontmatter because the editor sends the full raw content; never apply the CLI default folder to a path with `/`.
- **Graph truth:** unresolved links are dropped; the view must communicate `truncated` and avoid implying a complete graph when capped.

## Core concepts

- **Confined file service:** one `vault` helper resolves the real root and returns a confined `*os.File`/`io.ReadSeeker`; the HTTP layer only chooses headers and streams.
- **Markdown pipeline:** `MarkdownView` owns the remark plugins and component overrides; wiki links become resolvable targets, relative assets become `/file?path=` URLs, Mermaid fences become SVG components.
- **Graph model:** backend returns stable path ids and resolved edges; the UI filters a copy and paints it with a custom canvas renderer.

## Visual Context

The graph view is the only visual/structural addition; its intended neuron aesthetic
(dark canvas, glowing soma, synapse edges, directional particles) is described in
[`docs/specs/web-rich-preview.md`](../../specs/web-rich-preview.md) §3.5. No Mermaid
diagram is needed for the plan itself.

## Research

Optional `dh-research` notes that back this plan (single registry:
`docs/research/`); write `None — no research consulted` when none apply, or
link notes as `../../research/<topic>.md`.

- None — no research consulted.

## Agent Selection

| Role | Selected agent | Why | Fallback |
|---|---|---|---|
| Backend implementation | `dh-software-engineer` | Go endpoints, confinement and tests | `general` |
| Frontend implementation | `dh-software-engineer` | React/Vite/Tailwind feature work and Vitest | `general` |
| Architecture consultation | `dh-software-architect` | Graph/streaming/editor design trade-offs | `general` |
| Scoped review | `dh-reviewer` | Contract and regression review | `general` |
| Browser pass and docs | `dh-documentor` | Testing knowledge, screenshots, evolution notes | `general` |
| Final sign-off | `dh-final-reviewer` | Full diff and acceptance review | `general` |

> Every sub-task's `Delegated to agent` must match an agent in this table; keep the table before `## Phases`.

## Phases

### Phase 1: Backend media and graph APIs

- **Status:** Completed
- **Parallelizable:** no
- **Depends on:** None

#### Sub-Task 1.1: Extend tree with file entries and stream raw files (Range, CSP, headers)

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** None
- **Files/Scope:** web/internal/vault/, web/internal/httpapi/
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

#### Sub-Task 1.2: Add PUT note update with direct confined atomic write, guards and 2 MiB cap

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 1.1
- **Files/Scope:** web/internal/cli/, web/internal/httpapi/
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

#### Sub-Task 1.3: Add graph scan and wiki target resolve endpoints with caps

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 1.1
- **Files/Scope:** web/internal/vault/, web/internal/httpapi/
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

#### Sub-Task 1.4: Review backend diff and tests against the contract

- **Status:** Completed
- **Delegated to agent:** dh-reviewer
- **Parallelizable:** no
- **Depends on:** 1.1, 1.2, 1.3
- **Files/Scope:** web/internal/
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

### Phase 2: Markdown rendering: Mermaid, links, media, HTML, search highlight

- **Status:** Completed
- **Parallelizable:** no
- **Depends on:** None

#### Sub-Task 2.1: Shared MarkdownView with Mermaid, wiki/md links, images and media embeds

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** None
- **Files/Scope:** web/ui/src/components/, web/ui/src/lib/, web/ui/src/api/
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

#### Sub-Task 2.2: Case-insensitive search-result highlighting without raw HTML

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 2.1
- **Files/Scope:** web/ui/src/components/SearchResults.tsx, web/ui/src/lib/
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

#### Sub-Task 2.3: Vitest coverage for markdown, links, media and highlight

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 2.1, 2.2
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

#### Sub-Task 2.4: Review markdown phase

- **Status:** Completed
- **Delegated to agent:** dh-reviewer
- **Parallelizable:** no
- **Depends on:** 2.1, 2.2, 2.3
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

### Phase 3: Editor, file previews and tree integration

- **Status:** Completed
- **Parallelizable:** no
- **Depends on:** None

#### Sub-Task 3.1: Markdown editor with lazy react-md-editor and PUT save flow

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** None
- **Files/Scope:** web/ui/src/components/, web/ui/src/api/, web/ui/src/App.tsx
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

#### Sub-Task 3.2: FileView for PDF, HTML, DOCX, XLSX, CSV, text, images, video and audio

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 3.1
- **Files/Scope:** web/ui/src/components/, web/ui/src/lib/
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

#### Sub-Task 3.3: Tree file entries and App/NoteView integration for file selection

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 3.1, 3.2
- **Files/Scope:** web/ui/src/components/TreePanel.tsx, web/ui/src/App.tsx, web/ui/src/api/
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

#### Sub-Task 3.4: Review editor/file-preview phase

- **Status:** Completed
- **Delegated to agent:** dh-reviewer
- **Parallelizable:** no
- **Depends on:** 3.1, 3.2, 3.3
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

### Phase 4: Neuron graph view

- **Status:** Completed
- **Parallelizable:** no
- **Depends on:** None

#### Sub-Task 4.1: Lazy force-graph view with filters, search and node-click navigation

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** None
- **Files/Scope:** web/ui/src/components/, web/ui/src/api/, web/ui/src/App.tsx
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

#### Sub-Task 4.2: Neuron visual design: glow, synapses, particles, labels, light/dark

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 4.1
- **Files/Scope:** web/ui/src/components/, web/ui/src/index.css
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

#### Sub-Task 4.3: Vitest coverage for graph filters and view states

- **Status:** Completed
- **Delegated to agent:** dh-software-engineer
- **Parallelizable:** no
- **Depends on:** 4.1
- **Files/Scope:** web/ui/src/test/, web/ui/src/components/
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

#### Sub-Task 4.4: Review graph phase

- **Status:** Completed
- **Delegated to agent:** dh-reviewer
- **Parallelizable:** no
- **Depends on:** 4.1, 4.2, 4.3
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

### Phase 5: Verification, docs and deployment

- **Status:** Completed
- **Parallelizable:** no
- **Depends on:** None

#### Sub-Task 5.1: Run qa/qa-full and fix regressions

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

#### Sub-Task 5.2: Browser pass in light/dark and update docs/testing + evolution

- **Status:** Completed
- **Delegated to agent:** dh-documentor
- **Parallelizable:** no
- **Depends on:** 5.1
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

#### Sub-Task 5.3: Final diff review, contract alignment and sign-off

- **Status:** Completed
- **Delegated to agent:** dh-final-reviewer
- **Parallelizable:** no
- **Depends on:** 5.1, 5.2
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

- **System-Wide Test:** `make -C web qa` and `make -C web qa-full` green (130 Go tests,
  167 Vitest tests, `govulncheck`/`osv-scanner` clean); Playwright pass on a throwaway vault
  covering Mermaid, wiki/media, HTML sandbox, PDF/DOCX/XLSX/CSV/TXT, editor save and graph
  filters/`#graph`/node list.
- **Completion Checklist:** contract checks (tree/file/update/graph/resolve), upstream CLI
  untouched, no private addresses/secrets, files <300 lines, docs/testing/architecture/
  security/evolution updated, ADR-0003 recorded.

## Execution Record

- **Execution status:** Completed
- **Executed at:** 2026-12-03
- **Workspace root:** `/home/varisnull/workspace/notesmd-web`
- **Repository kind:** workspace (single repository; nested Go module + pnpm package)
- **Repository path:** `.`
- **Branch / worktree:** `feat/rich-preview-graph` (merged to `main` after verification)
- **Commit range:** `ba3708a..062835e`
- **Plan path:** docs/plans/rich-preview-graph/plan.md
- **Mirrored plan path:** none
- **Summary:**
  - Backend: file tree entries, raw file streaming (Range/HEAD, CSP sandbox), direct atomic
    `PUT /note` (2 MiB), graph scan (2000/5000 caps) and wiki resolve; 130 Go tests.
  - UI: Mermaid, wiki/relative links, media/HTML previews, search highlight, PDF/DOCX/XLSX/
    CSV/TXT viewers, lazy `@uiw/react-md-editor`, neuron force graph with filters/search/
    accessible node list; 167 Vitest tests.
  - Security/supply chain: `katex` 0.18.10 override for the Mermaid transitive advisory;
    `qa-full` clean.
- **Architectural changes:** ADR-0003; `docs/specs/web-rich-preview.md`; `/file`, `PUT /note`,
  `/graph`, `/resolve`; direct atomic edit bypassing CLI normalization.
- **References:** [`tasks/review.md`](tasks/review.md),
  [`tasks/review-phase-1.md`](tasks/review-phase-1.md),
  [`tasks/review-phase-2.md`](tasks/review-phase-2.md),
  [`tasks/review-phase-3.md`](tasks/review-phase-3.md),
  [`tasks/review-phase-4.md`](tasks/review-phase-4.md),
  [`tasks/review-final-resolution.md`](tasks/review-final-resolution.md),
  [`docs/evolution/observations/2026-12-03-rich-preview-graph.md`](../../evolution/observations/2026-12-03-rich-preview-graph.md),
  [`docs/adrs/2026-12/2026-12-03-rich-preview-graph.md`](../../adrs/2026-12/2026-12-03-rich-preview-graph.md).

## Open Questions

- Wiki embeds resolve note-relative; a global `attachments/` folder needs a dedicated asset
  resolver or a documented convention.
- Legacy `.doc`/`.xls` are download-only; OOXML (`.docx`/`.xlsx`) is the conversion path.
- Graph folder/tag/search state is in-memory; URL persistence/deep-linking is a follow-up.
- `cgr` indexing remains blocked by its SQLite executor (unrelated; see
  `docs/setup/code-graph.md`).
