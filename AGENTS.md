# notesmd-web — Agent Guide

`notesmd-web` is a **fork of [`Yakitrak/notesmd-cli`](https://github.com/Yakitrak/notesmd-cli)**
that adds a local web interface for Obsidian vaults. The upstream CLI is kept
byte-for-byte pristine so `upstream/main` can be merged at any time.

- Product code: `web/` (Go API + React/Vite/Tailwind UI).
- Upstream CLI code: `cmd/`, `pkg/`, `vendor/`, root `main.go`, `go.mod`,
  `go.sum`, `Makefile`, `README.md`, `.github/`, `.githooks/`,
  `.goreleaser.yml`, `.golangci.yml`.
- Harness/tooling (additive): `AGENTS.md`, `WORKSPACE.md`,
  `WORKTREE_LIFECYCLE.md`, `opencode.jsonc`, `.pre-commit-config.yaml`,
  `docs/` (harness and product docs).

## Golden rules

1. **Never edit an upstream file.** All product work is additive under `web/`.
   Tooling/docs may add new root files; they must not modify CLI sources.
2. **Do not import the CLI Go packages.** The web module talks to the
   `notesmd-cli` binary through `os/exec`, so upstream internal refactors do
   not break the web build.
3. **Writes are opt-in.** The server binds `127.0.0.1` and starts read-only;
   `--allow-write` enables create/daily note endpoints.
4. **Path confinement is non-negotiable.** Vault roots come from the CLI
   registry; every relative path is cleaned, checked against the resolved root
   with `filepath.Rel`, and symlinks are skipped.
5. **No shell.** `exec.CommandContext` with argument arrays, a 10 s timeout and
   capped output. Never `sh -c`.
6. **Files stay under 300 lines.** TDD: failing test first, minimal
   implementation, then refactor.

## Layout

```
web/
├── cmd/notesmd-web/       # binary entrypoint
├── internal/cli/          # notesmd-cli exec adapter (search/create/daily)
├── internal/vault/        # registry guard, confinement, tree/file/note, graph, resolve
├── internal/httpapi/      # routes, file streaming, update, graph, SPA
├── internal/config/       # flags/env
├── testdata/vault/        # fixture vault (notes, folders, .obsidian/)
├── testdata/assets/       # HTML/CSV/TXT/PNG/MP3/MP4/PDF/DOCX/XLSX fixtures
├── ui/                    # React 19, Vite, Tailwind 4, TanStack Query
└── scripts/qa.sh          # fast/full gate
```

The HTTP contracts are [`docs/specs/web-mvp.md`](docs/specs/web-mvp.md) and
[`docs/specs/web-rich-preview.md`](docs/specs/web-rich-preview.md).
Architecture and decisions: [`docs/architecture/index.md`](docs/architecture/index.md)
and [`docs/adrs/`](docs/adrs/).

Key UI boundaries: `MarkdownView` (GFM/Mermaid/wiki/media), `FileView`
(PDF/HTML/DOCX/XLSX/CSV/media), `NoteEditor` (lazy `@uiw/react-md-editor`) and
`GraphView`/`GraphCanvas` (lazy force graph). Raw HTML/SVG/XML files are served
with a sandbox CSP; markdown raw HTML stays disabled.

## Commands

Run from the repository root:

```bash
make -C web dev          # Go API (127.0.0.1:8787) + Vite dev server (5173)
make -C web build        # UI build + embed + Go binary at web/bin/notesmd-web
make -C web test         # go test ./... and pnpm test
make -C web qa           # fast gate: gofmt, go vet, staticcheck, tests, biome, tsc
make -C web qa-full      # qa + build + govulncheck + osv-scanner
```

Manual smoke test:

```bash
make -C web build
./web/bin/notesmd-web --allow-write
# open http://127.0.0.1:8787
```

Go 1.26.1+ (the toolchain lives in `~/.local/go` on this machine), Node 24,
pnpm 12.

## Upstream sync

```bash
git fetch upstream
git switch main
git merge --ff-only upstream/main
make -C web test
```

If a merge conflicts in `web/`, resolve it there; a conflict in an upstream
file means the golden rule was broken. Re-tag the fork only after the web
contract still passes.

## Testing and docs

- Go: unit tests beside the package (`*_test.go`), `httptest` for handlers, a
  fake CLI runner; one optional integration test skips when `notesmd-cli` is
  absent.
- UI: Vitest + Testing Library; `pnpm build` must succeed.
- UI changes require a real browser pass (Chrome DevTools MCP) in light and
  dark mode. Record new routes, selectors or flows in `docs/testing/`.
- Update `docs/architecture/` with any structural change and add an ADR under
  `docs/adrs/<YYYY-MM>/` for architectural decisions.
- Generated docs are owned by the documentation agent; `docs/plans/` stays
  read-only to it.

## Dev Harness

This project is managed with the dev-harness plugin (dev-harness-skills v0.14.1,
installed project-scoped under `.opencode/plugins/dev-harness-skills/`):

- **Plans:** `docs/plans/<slug>/plan.md` (phases → sub-tasks with
  `Pending | In Progress | Completed`). Use `dh_plan_read`,
  `dh_plan_create`, `dh_plan_update_status` (Code Mode: `tools.dh.<tool>`)
  instead of hand-editing status markers.
- **Loop:** `dh-grill-sdd` → `dh-planning`, then `dh-execute-plan` →
  `dh-execute-plan-task` (each sub-task delegated to its `Delegated to agent`),
  `dh-simplify`, `dh-review` + `dh-code-review`, `dh-preflight` +
  `dh-artifact-check`, `dh-final-review`, `dh-create-documentation`.
- **Fast mode:** `dh-execute-plan-fast` / `dh-execute-plan-task-fast` with the
  end-of-plan gates run once.
- **Exploration:** `dh-explore`; structural questions: `dh-code-query` after
  `cgr sync`. cgr indexing is currently blocked by an upstream SQLite executor
  error (`docs/setup/code-graph.md`); use `dh-explore`/`rg` until it is fixed.
- **Blockers halt automation:** three consecutive validation failures or an
  unresolved P0/P1 finding stop the loop and require guidance. Never mark a
  phase Completed around a blocker.
- **Security:** `dh-threat-model` / `dh-security-audit`; active probing only
  with written authorization.

## System context

- Host: Jetson Orin Nano, Ubuntu 22.04, `aarch64`, 8 GB unified RAM.
- `notesmd-cli` v0.3.9 is installed at `/usr/local/bin/notesmd-cli` and has
  registered vaults; the web server reads that registry.
- Deployed instance: `notesmd-web.service` on `127.0.0.1:8787`, behind nginx
  TLS `:8092` (LAN/Tailscale ACL, local CA). Writes are enabled by operator
  decision; there is no authentication. Exact addresses live in the private
  `jetson-nano-server` ops repository.
- Go 1.27.4 (`~/.local/go`), Node 24, pnpm 12, `staticcheck`, `govulncheck`,
  `pre-commit`, `osv-scanner`, `cgr`.
- Keep two CPU cores free on builds (`CARGO_BUILD_JOBS`-style cap does not
  apply here: use `go build -p 4`, `pnpm --child-concurrency=4`).
