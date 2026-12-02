# ADR-0001 — Web overlay on a pristine notesmd-cli fork

- **Status:** Accepted
- **Date:** 2026-12-02
- **Deciders:** repository maintainer
- **Related:** [`docs/specs/web-mvp.md`](../../specs/web-mvp.md) (binding contract),
  [`docs/architecture/index.md`](../../architecture/index.md)
- **Supersedes:** none

## Context

The fork needs a local web interface for Obsidian vaults while the upstream CLI continues to
receive fixes and releases. The forces:

- **Upstream velocity.** `Yakitrak/notesmd-cli` ships frequently; every modified upstream file
  turns each future merge into manual work, and any divergence compounds.
- **Non-trivial domain logic already exists.** Vault registry, default folder resolution,
  daily-note format/template handling, link rewriting and content search live in `pkg/actions`
  and `pkg/obsidian`. Re-implementing them in the web layer would fork behaviour, not just code.
- **Single-machine, single-user tool.** The server runs on the user's laptop beside the vault.
  There is no identity model, no multi-tenancy and no tolerance for a remote attack surface.
- **Local filesystem is the most expensive boundary to get wrong.** A path-traversal defect in
  a service holding a vault root is a read of any file the user can read.
- **Distribution should stay trivial.** A user installs one binary; no Node runtime, no static
  asset directory, no reverse proxy.
- **Two implementation streams run in parallel** (Go API and React UI), so the HTTP contract has
  to be frozen before either side is complete.

## Decision

### D1 — Overlay fork, not a patch

The upstream tree (`cmd/`, `pkg/`, `vendor/`, root `go.mod`/`go.sum`, `main.go`, `Makefile`,
`README.md`, upstream docs, `.github/`, `.githooks/`, `.goreleaser.yml`, `.golangci.yml`) is
read-only. All product code lives under `web/` as its own Go module plus a pnpm package at
`web/ui`. Root additions are limited to harness and product documentation files. Upstream main
must be mergeable with `git merge --ff-only` at any time.

### D2 — Integrate through the binary, not through Go imports

`web/` never imports `github.com/Yakitrak/notesmd-cli/...`. The adapter in `internal/cli` runs
`notesmd-cli` with `exec.CommandContext`, an argv array, a 10 s timeout and 1 MiB caps on
stdout/stderr. The contract between the two halves is the documented command surface
(`list-vaults`, `search-content`, `create`, `daily`, `--version`) and, where available, the JSON
those commands emit — not Go signatures. An interface (`CLIRunner`) plus a fake keep unit tests
free of a real binary.

### D3 — Hybrid data path: direct reads, delegated search and writes

Tree listing and note bodies are read directly from the resolved vault root, confined by a
single gate (`Clean`, `EvalSymlinks` on root and candidate, `filepath.Rel` containment, symlinks
skipped, `.md` only, 2 MiB note cap, 500-entry tree cap). Search and all writes go through the
CLI. Rationale: `list` prints human bullets without size/mtime and without pagination, `print`
resolves a note by name rather than exact path and appends formatting; a process per directory
would buy nothing. Conversely, search, create and daily carry registry, template, link-rewrite
and default-folder semantics that must not be duplicated.

### D4 — Safe by default

- Bind `127.0.0.1:8787`; there is no authentication, so the loopback bind *is* the security
  model. Exposing the service is an architecture change, not a flag.
- Writes are off unless `--allow-write` / `NOTESMD_WEB_ALLOW_WRITE=1`; read-only mode still
  serves the UI and returns `403` on create/daily.
- Write requests require `Content-Type: application/json`, `X-NotesMD-Web: 1`, an `Origin` whose
  host is loopback when present, and a `Host` in the loopback allowlist (DNS-rebinding guard).
  The custom header forces a cross-origin preflight the server never grants (CSRF).
- No shell: argv arrays only. Fixed response headers (`nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: no-referrer`), markdown rendered without raw HTML.

### D5 — Single binary with an embedded UI

The Vite build output is embedded via `//go:embed all:ui/dist` in `web/embed.go` and served by
the Go binary. The build order is UI build → Go build; a placeholder keeps a fresh clone
compilable and the HTTP layer answers `503` when `index.html` is absent. No runtime asset
directory, no CORS, no static host.

### D6 — Contract first, gates documented

`docs/specs/web-mvp.md` is binding for routes, payloads, status codes and error codes. The
architecture page states intended structure and honest implementation status. Any structural
change updates `docs/architecture/` and lands an ADR under `docs/adrs/<YYYY-MM>/`. Routes,
`data-testid` selectors and browser flows are recorded in `docs/testing/index.md`; UI changes get
a real browser pass in light and dark mode.

## Consequences

### Positive

- Upstream merges stay mechanical: no upstream file is ever edited, so `--ff-only` succeeds and
  conflicts can only occur in `web/`.
- Upstream keeps fixing the CLI (search quality, template handling, link rewrites); the web layer
  inherits those fixes without a porting step.
- One artifact to ship and run; no Node at runtime, no static-file deployment, no proxy.
- The Go surface stays small and testable: an `httptest` router, a fake CLI runner, and vault
  tests against a fixture directory — no registry, no binary, no network.
- Failing closed: forgetting `--allow-write` yields a read-only server, not an open one.
- Backend and UI can be built in parallel against one frozen contract.

### Negative

- **Exec overhead and a JSON bridge.** Every search page, create and daily call spawns a
  process and parses stdout. The cost lands per human interaction, not per row, so it is
  acceptable; it is still the dominant latency of those endpoints and must not be hidden behind
  a busy loop.
- **CLI output is not a versioned API.** `list-vaults` and `search-content` have JSON modes, but
  the rest is display text, and domain failures surface as exit status plus a message. Error
  classification is best-effort until the CLI exposes exit codes.
- **No compile-time protection.** An upstream flag rename only surfaces at runtime. Unit tests use
  the fake runner by design, so the real guard is an integration test against a real binary plus
  the post-merge gate — and coverage of all four commands there is a follow-up, not a given.
- **argv transport limit.** `create --content` passes the body as one argument; Linux caps a
  single argument at 131072 bytes (`MAX_ARG_STRLEN`). The create/daily content cap is set to
  96 KiB, below that limit, with a boundary test (see Risks).
- **Duplicated path semantics.** The vault service re-implements path validation that the CLI
  also performs internally; the two can drift in edge cases (case sensitivity, encoded segments,
  Windows separators).
- **Build coupling.** A usable `go build` needs a UI build first; with only the placeholder the
  binary runs and answers `503`, which is a deliberate compromise, not a feature.
- **The riskiest control is ours.** Path confinement now lives in web code and must be tested as
  a security boundary, not as a helper function.

### Risks and mitigations

| Risk | Mitigation |
|---|---|
| Path traversal via `..`, absolute paths, encoded segments or symlinks | one confinement helper used by every read; `EvalSymlinks` + `filepath.Rel`; symlinks skipped in listings; table-driven traversal tests |
| Accidental remote exposure | loopback default; `Host` allowlist; no auth ⇒ documentation states exposure requires an ADR and an auth design |
| CSRF / DNS rebinding against a localhost service | custom header + JSON content type force preflight; `Origin`/`Host` equality; `Host` allowlist on writes |
| Upstream flag/JSON drift | minimum CLI v0.3.9, version surfaced in `/api/health`, merge procedure runs the web gate before re-tagging |
| `E2BIG` on large content | create/daily content is capped at 96 KiB (below `MAX_ARG_STRLEN`); a boundary test covers it |
| Fork drift (someone edits an upstream file) | golden rule, review, and the `git diff --stat upstream/main...HEAD` acceptance check |
| Stale embedded bundle | build ordering in `web/Makefile`; `qa-full` rebuilds the UI before `govulncheck` |
| Duplicate vault names / malformed registry | surface as `500 cli_error`; do not guess a vault root from names |

### Documentation and operational consequences

- **The contract is binding.** A change to a route, status code, error code or payload shape is
  a change to `docs/specs/web-mvp.md` first; the implementation follows.
- **`docs/testing/` moves with the UI.** Renaming a route, a `data-testid` or a browser flow
  updates the testing knowledge base (`docs/testing/index.md`) in the same change; a new flow
  adds an entry. A UI change without a light/dark browser pass is incomplete.
- **Security boundaries have a second home.** `docs/security/security-profile.md` carries the
  threat model and SR-1..SR-8; a change to a boundary (bind, write flag, guards, confinement)
  updates the profile and this ADR together.
- **Upstream merge procedure** (documented in `AGENTS.md`, repeated here as the operating rule):
  `git fetch upstream && git switch main && git merge --ff-only upstream/main && make -C web test`.
  A conflict inside `web/` is resolved locally; a conflict in an upstream file is a defect and
  must be reverted before proceeding. Re-tag only after the contract acceptance criteria pass.
- **Release cadence is independent:** upstream tags (`v0.3.x`) are not the web version; the web
  binary starts at `0.1.0` and is versioned separately until its first release tag.

## Alternatives considered

| Alternative | Why rejected |
|---|---|
| **A. Import the CLI packages in-process** (`pkg/actions`, `pkg/obsidian`) | Richest error detail and no spawn cost, but couples the web build to internal APIs; every upstream refactor becomes a merge conflict, and the module would have to track `vendor/` and the root `go.mod`. Contradicts D1. |
| **B. Re-implement registry, search and create in `web/`** | Duplicates Obsidian registry parsing, default-folder rules, daily templates and link rewriting; drift would be silent and user-visible. Rejected outright. |
| **C. Separate repository or service, depending on an installed CLI** | Clean separation, but two artifacts and two versions to coordinate, and the "one binary" story disappears. Revisit only if the fork itself is abandoned. |
| **D. Patch upstream with a `serve` subcommand** | Best UX (one binary for CLI and web) and no exec cost, but modifies upstream, guarantees conflicts and breaks the fork premise. Rejected. |
| **E. All filesystem I/O through the CLI (`list`, `print`)** | `list` emits display bullets with no size/mtime and no pagination; `print` resolves by name (ambiguous with duplicate basenames) and formats output. One process per directory would be slower and less structured than a confined read. Search and writes stay on the CLI because their logic is substantial. |
| **F. Wails/Electron desktop shell** | Heavier distribution, a native toolchain per platform, no plain-browser access — while still needing the same HTTP API underneath. Rejected. |

## Follow-ups

1. **Done:** create/daily content capped at 96 KiB with a boundary test.
2. Define an exit-code-based mapping for CLI failures (notably "note exists" → `409`).
3. Add a `go list -deps ./...` assertion to `web/scripts/qa.sh` so the no-import rule is
   machine-checked.
4. Decide whether vault-root resolution is cached (TTL) or per request, with an invalidation
   rule for `add-vault`/`remove-vault`.
5. Record routes, selectors and flows in `docs/testing/` once the UI lands.

## References

- `docs/specs/web-mvp.md` — the binding HTTP/UI contract.
- `docs/architecture/index.md` — system context, components, flows, status.
- Upstream CLI v0.3.9: `list-vaults`, `search-content`, `create`, `daily`, `print`, `list`.
- `AGENTS.md` — golden rules, commands, upstream sync procedure.
