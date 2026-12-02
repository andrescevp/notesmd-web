# notesmd-web — Web MVP contract

Status: accepted for the first implementation.
Date: 2026-12-02.

## 1. Goal

Add a local web interface for Obsidian vaults on top of the
[`notesmd-cli`](https://github.com/Yakitrak/notesmd-cli) fork. The upstream CLI
code stays untouched so `upstream/main` can be merged at any time; every new
line of product code lives under `web/`.

The web service is a thin Go API that:

- resolves registered vaults through the `notesmd-cli` binary;
- reads trees and note contents directly from the resolved vault root with
  strict path confinement;
- delegates search and writes to the CLI binary (no Go imports from the CLI);
- serves a React + Vite + Tailwind single-page UI from an embedded build.

## 2. Non-goals (v1)

- Editing, moving, deleting or renaming notes.
- Multi-user authentication; public-internet exposure.
- Obsidian plugin APIs, live sync, graph view or backlinks.
- Parsing or reimplementing the CLI configuration format.
- TLS termination in-process: nginx is the TLS terminator for the deployed
  LAN/Tailscale instance.

## 3. Repository rules

- Upstream paths (`cmd/`, `pkg/`, `vendor/`, root `go.mod`, `go.sum`,
  `main.go`, `Makefile`, `README.md`, `docs/` upstream pages, `.github/`,
  `.githooks/`, `.goreleaser.yml`, `.golangci.yml`) are read-only.
- New product code: `web/`. Harness/tooling files at the root are additive:
  `AGENTS.md`, `WORKSPACE.md`, `WORKTREE_LIFECYCLE.md`, `opencode.jsonc`,
  `.pre-commit-config.yaml`, and harness docs under `docs/`.
- The Go web module must not import `github.com/Yakitrak/notesmd-cli/...`. It
  talks to the binary through `os/exec`, so upstream refactors only affect the
  CLI command surface.

## 4. Layout

```
web/
├── go.mod                         module github.com/andrescevp/notesmd-web/web
├── embed.go                       //go:embed all:ui/dist
├── cmd/notesmd-web/main.go        flags, wiring, graceful shutdown
├── internal/config/               flags + env
├── internal/cli/                  exec adapter (list, search, create, daily)
├── internal/vault/                registry guard, path safety, tree, read
├── internal/httpapi/              router, handlers, middleware, static SPA
├── testdata/vault/                fixture vault for tests and the demo
├── ui/                            React 19 + Vite + Tailwind 4
├── scripts/qa.sh                  fast/full quality gate
└── Makefile                       dev, build, test, qa
```

## 5. Runtime

- Default address: `127.0.0.1:8787` (`--addr`, `NOTESMD_WEB_ADDR`).
- CLI binary: `notesmd-cli` (`--cli`, `NOTESMD_CLI_BIN`).
- Writes: disabled by default (`--allow-write`, `NOTESMD_WEB_ALLOW_WRITE=1`).
- Trusted public origins for a reverse proxy: `--trusted-origin` (repeatable) or
  `NOTESMD_WEB_TRUSTED_ORIGINS` (comma-separated). Exact `scheme://host[:port]`
  only; no wildcards.
- Read-only mode still serves the UI; create/daily endpoints return `403`.
- When exposed through nginx, the Go server stays on `127.0.0.1`; nginx
  terminates TLS and restricts source ranges. The public `Host` and `Origin`
  are preserved and checked against the trusted list.
- Graceful shutdown on `SIGINT`/`SIGTERM`, 10 s timeout.
- Go 1.26+ (module baseline: `go 1.26.1`).

## 6. HTTP API

All JSON responses are UTF-8. Errors use one envelope:

```json
{"error":{"code":"invalid_path","message":"path escapes the vault"}}
```

Status codes: `400` invalid input, `403` writes disabled or blocked request,
`404` missing vault/note, `500` CLI or I/O failure, `503` UI bundle missing.
(`409` is reserved and unused in v1.)

`error` mode is "do not overwrite": the CLI leaves an existing note unchanged
and exits 0, so the API still answers `201`; the UI refetches the tree to show
the existing note.

### `GET /api/health`

```json
{
  "status": "ok",
  "version": "0.1.0",
  "writeEnabled": false,
  "cli": {"path": "notesmd-cli", "version": "v0.3.9"}
}
```

CLI version is best-effort (`notesmd-cli --version`); a failure reports an
empty version, not a 500.

### `GET /api/vaults`

```json
{
  "vaults": [
    {"name": "notes", "path": "/home/user/notes", "isDefault": true}
  ],
  "default": "notes"
}
```

Source: `notesmd-cli list-vaults --json` plus
`notesmd-cli list-vaults --default --path-only` (best-effort). Vault names are
the registry basename; duplicate names are rejected by the CLI and surface as
`500 cli_error`.

### `GET /api/vaults/{vault}/tree?path=relative/dir`

```json
{
  "vault": "notes",
  "path": "relative/dir",
  "entries": [
    {"name": "Projects", "path": "relative/dir/Projects", "type": "dir"},
    {"name": "Inbox.md", "path": "relative/dir/Inbox.md", "type": "note",
     "size": 812, "modified": "2026-12-02T18:00:00Z"}
  ],
  "truncated": false
}
```

Rules:

- `path` is vault-relative, slash-separated, cleaned; absolute paths and any
  `..` segment are rejected with `400 invalid_path`.
- Only directories and `.md` files are returned; names beginning with `.` and
  symlinks are skipped.
- Directories sort before notes, then case-insensitive by name.
- At most 500 entries; `truncated: true` when the directory has more.
- Missing directory: `404 not_found`.

### `GET /api/vaults/{vault}/note?path=Note.md`

```json
{
  "vault": "notes",
  "path": "Folder/Note.md",
  "name": "Note.md",
  "content": "# Note\n...",
  "size": 1234,
  "modified": "2026-12-02T18:00:00Z"
}
```

Rules: `.md` only, path-confined, regular files only, maximum 2 MiB
(`413 too_large`), missing file `404 not_found`.

### `GET /api/vaults/{vault}/search?q=term&page=1&pageSize=25`

```json
{
  "vault": "notes",
  "query": "term",
  "page": 1,
  "pageSize": 25,
  "total": 3,
  "hasMore": false,
  "results": [
    {"file": "Folder/Note.md", "line": 4, "content": "the term here",
     "matchType": "content"}
  ]
}
```

Source: `notesmd-cli search-content <term> --vault <vault> --no-interactive
--format json --page <page> --page-size <size>`. `page` is 1-based; `pageSize`
defaults to 25 and is capped at 100. The CLI JSON keys are
`total_results`/`has_more`/`results` and are mapped to the API shape. Empty
query: `400 invalid_query`.

### `POST /api/vaults/{vault}/notes`

Request:

```json
{"name": "Folder/Note", "content": "# Note", "mode": "error"}
```

`mode` is `error` (default), `append` or `overwrite`. Source:
`notesmd-cli create --vault <vault> --content <content> [--append|--overwrite] -- <name>`.
The CLI applies the vault's default folder and validates the path.

Response `201`:

```json
{"ok": true, "vault": "notes", "name": "Folder/Note"}
```

Validation: name 1..200 characters, no control characters, not absolute, no
`..` segment; content at most 96 KiB (98304 bytes) because the CLI receives it
as a single argv element and Linux caps that at 131072 bytes. Requires
`--allow-write`.

### `POST /api/vaults/{vault}/daily`

Request: `{"content": "optional text"}`. Source:
`notesmd-cli daily --vault <vault> --editor --content <content>` with
`EDITOR=/bin/true` in the child environment, so the CLI applies its daily-note
folder/format/template logic without opening a desktop app.

Response `200`: `{"ok": true, "vault": "notes"}`. Content is capped at 96 KiB;
requires `--allow-write`.

### Writes: request guards

- `Content-Type: application/json` required.
- `X-NotesMD-Web: 1` header required (forces a CORS preflight cross-origin,
  which the server never grants).
- If `Origin` is present it must be loopback (`localhost`, `127.0.0.1`,
  `[::1]`, any port) or exactly match a configured `--trusted-origin` /
  `NOTESMD_WEB_TRUSTED_ORIGINS` entry. No wildcards, reflection or suffix
  matching. This allows the Vite dev server on `:5173` and a TLS reverse proxy.
- Host must be `localhost`, `127.0.0.1`, `[::1]`, the configured bind host, or
  the host of a trusted origin (DNS-rebinding guard).

## 7. UI

Single page, three zones:

1. Sidebar: vault selector, breadcrumb/tree navigation, "New note" and "Daily
   note" actions (disabled when writes are off).
2. Main: note preview rendered with `react-markdown` + `remark-gfm` (raw HTML
   is not enabled), or search results when the search box is active. A YAML
   frontmatter block at the start of the note is parsed with the `yaml` package
   and shown as a **Properties** card above the body (scalar arrays such as
   `tags` become chips; the block is removed from the markdown). Malformed YAML
   shows a warning and keeps the raw note visible.
3. Header: current vault, write-mode badge, light/dark toggle, refresh.

State: TanStack Query v5. Keys `["vaults"]`, `["tree", vault, path]`,
`["note", vault, path]`, `["search", vault, query, page]`. A successful create
invalidates `["tree", vault]`. Loading, empty and error states are explicit.

Design: LibreSurvey-style restrained dashboard tokens (OKLCH, hairline
borders, no shadows on content, Inter). Light and dark must both work.

## 8. Security

- The Go server binds loopback; nginx is the only external listener and applies
  TLS + LAN/Tailscale ACLs. There is no authentication.
- No shell interpolation: `exec.CommandContext` with argument arrays.
- 10 s timeout per CLI call; stdout/stderr capped at 1 MiB; note read capped at
  2 MiB; create/daily content capped at 96 KiB (argv limit).
- Vault roots are resolved with `filepath.EvalSymlinks`; every candidate path
  is checked to remain inside the resolved root. Symlinks inside the vault are
  skipped for reads and listings.
- Response headers: `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`.
- Markdown is rendered without raw HTML.

## 9. Acceptance criteria

- `make -C web test` passes (Go unit/httptest + Vitest).
- `make -C web build` produces `web/bin/notesmd-web` and `web/ui/dist`.
- `go vet ./...`, `gofmt -l .` (in `web/`) and `staticcheck ./...` are clean.
- Manual smoke test against a temporary registered vault:
  health, vault list, tree, note read, search, create (with writes enabled),
  and `403` for writes when disabled.
- `git diff --stat upstream/main...HEAD` shows no modified upstream file other
  than additive root tooling/docs.
- UI verified in a real browser (Chrome DevTools MCP) in light and dark mode.
