# Architecture — notesmd-web

Status: describes the **intended** v1 architecture. The server internals and the UI are
being implemented in parallel; §9 records what actually exists in the tree today.

Authority: [`docs/specs/web-mvp.md`](../specs/web-mvp.md) is the binding contract. Where
this page and the contract disagree, the contract wins and this page is corrected.

Last reviewed: 2026-12-02.

## 1. Summary

`notesmd-web` is a local, single-user web interface for Obsidian vaults, delivered as an
**overlay fork** of [`Yakitrak/notesmd-cli`](https://github.com/Yakitrak/notesmd-cli).
One Go binary serves an embedded React SPA and a small JSON API on `127.0.0.1:8787`.

It does not re-implement the CLI. Vault resolution, search and writes are delegated to
the `notesmd-cli` executable over argv. Only the cheap read-only path (tree, note body)
touches the filesystem directly, behind a single path-confinement gate.

| Boundary | Inside | Outside |
|---|---|---|
| Repository | `web/` (Go module `github.com/andrescevp/notesmd-web/web` + UI), additive harness files | upstream CLI tree: `cmd/`, `pkg/`, `vendor/`, root `go.mod`/`go.sum`, `main.go`, `Makefile`, `.github/` |
| Process | one `notesmd-web` binary; children are short-lived `notesmd-cli` processes | editor and Obsidian apps, the user's shell |
| Network | LAN/Tailscale → nginx TLS :8092 → loopback HTTP `127.0.0.1:8787`; no authentication | public internet, port-forwarding |
| Data | read-only vault views; opt-in note creation | edit/delete/move/rename, sync, backlinks, graph |

## 2. System context

```mermaid
flowchart LR
  subgraph client["LAN / Tailscale client"]
    SPA["Browser<br/>React SPA · TanStack Query"]
  end

  subgraph edge["nginx TLS :8092<br/>ACL LAN/Tailscale · local CA"]
    NGX["reverse proxy"]
  end

  subgraph proc["notesmd-web — single Go binary · 127.0.0.1:8787"]
    HTTP["httpapi<br/>router · guards · JSON envelope"]
    EMB["embed.go<br/>go:embed all:ui/dist"]
    VLT["vault<br/>registry guard · confinement · tree · note"]
    CLIAD["cli<br/>exec adapter · fake runner in tests"]
  end

  subgraph host["Host filesystem"]
    BIN["notesmd-cli binary<br/>v0.3.9+"]
    REG["CLI vault registry"]
    FS["Obsidian vault<br/>*.md · .obsidian/"]
  end

  SPA -->|"HTTPS"| NGX
  NGX -->|"HTTP loopback<br/>Host/Origin preserved"| HTTP
  HTTP -->|"index.html + hashed assets"| EMB
  HTTP -->|"read path"| VLT
  HTTP -->|"exec path"| CLIAD
  VLT -.->|"vault roots via list-vaults"| CLIAD
  VLT -->|"ReadDir / ReadFile<br/>confined · .md only"| FS
  CLIAD -->|"exec.CommandContext · argv only"| BIN
  BIN -->|"search-content · create · daily"| FS
  BIN -->|"list-vaults · default vault"| REG
```

In the deployed topology, clients never reach the Go listener directly: nginx
terminates TLS on `:8092`, applies the LAN/Tailscale ACL, and proxies to
`127.0.0.1:8787` with the original `Host`/`Origin`. The Go server trusts only
the exact public origins passed with `--trusted-origin`; loopback remains
implicitly trusted for local tools and the Vite dev server.

Two distinct paths leave the HTTP layer:

- **Read path** (`vault`): vault name resolved once, then direct `os.ReadDir` / `os.ReadFile`
  inside the confined root. No child process per directory or per note.
- **Exec path** (`cli`): a short-lived `notesmd-cli` process per search page, per create and
  per daily call. The binary is the only component that knows the registry format, the
  default folder, daily-note format/template and search semantics.

## 3. HTTP surface and its data source

| Endpoint | Data path | Data source |
|---|---|---|
| `GET /api/health` | exec (best-effort) | `notesmd-cli --version`; failure yields an empty version, not an error |
| `GET /api/vaults` | exec | `list-vaults --json` + `list-vaults --default --path-only` |
| `GET /api/vaults/{vault}/tree` | read | filesystem, confined |
| `GET /api/vaults/{vault}/note` | read | filesystem, confined, ≤ 2 MiB |
| `GET /api/vaults/{vault}/search` | exec | `search-content --no-interactive --format json --page --page-size` |
| `POST /api/vaults/{vault}/notes` | exec | `create --content [--append|--overwrite] -- <name>` |
| `POST /api/vaults/{vault}/daily` | exec | `daily --editor --content` with `EDITOR=/bin/true` |

`list-vaults` accepts `--json` **or** `--path-only` (mutually exclusive), so reading the
registry and the default vault takes two execs. Errors use one envelope,
`{"error":{"code","message"}}`, and one status vocabulary: 400, 403, 404, 409, 413, 500, 503.

## 4. Components and responsibilities

| Component | Path | Responsibility |
|---|---|---|
| Entrypoint | `web/cmd/notesmd-web` | flags, composition root, `http.Server`, graceful shutdown (10 s) |
| Config | `web/internal/config` | flag/env resolution for `--addr`, `--cli`, `--allow-write` |
| CLI adapter | `web/internal/cli` | argv construction, 10 s timeout, 1 MiB stdout/stderr caps, JSON decode, error classification |
| Vault service | `web/internal/vault` | registry guard, path confinement, tree listing (500-entry cap), note read (2 MiB cap) |
| HTTP layer | `web/internal/httpapi` | routing, middleware/guards, DTOs, error mapping, static SPA + 503 when the bundle is absent |
| Embedded UI | `web/embed.go`, `web/ui` | `//go:embed all:ui/dist`; React 19 + Vite + Tailwind 4 + TanStack Query v5 |

Test seams:

- `CLIRunner` (exec port) — implemented over `os/exec`; the tests substitute a fake.
- `VaultLister` (registry port) — implemented over the CLI adapter, so vault tests never
  need a real registry or a real binary. The one integration test skips when
  `notesmd-cli` is absent.

### Dependency rule

`cmd → internal/{config,cli,vault,httpapi}`, `httpapi → vault, cli` (interfaces),
`vault → its own lister port`, `cli → stdlib`. No cycles.

**Hard rule:** the web module never imports `github.com/Yakitrak/notesmd-cli/...` and never
imports from the root `vendor/` tree. Upstream internals may be refactored freely; only the
documented CLI command surface is a contract. Today the rule is reviewed by hand and
asserted in the acceptance criteria; a `go list -deps ./...` assertion in `web/scripts/qa.sh`
is a follow-up (§10).

## 5. Data and control flows

### 5.1 Read — vaults, tree, note

1. Resolve the vault name to its absolute root through the lister (an exec, unless the root
   cache lands — §10); unknown name → `404 not_found`.
2. Validate `path`: vault-relative, slash-separated, no absolute path, no `..` segment
   (`400 invalid_path`); note reads additionally require a `.md` suffix.
3. Confinement: `root = EvalSymlinks(vaultRoot)`, `candidate = EvalSymlinks(Join(root, path))`,
   then `filepath.Rel(root, candidate)` must not escape. Symlinked entries are skipped.
4. `os.ReadDir` — directories before notes, then case-insensitive by name; dotfiles, symlinks
   and non-`.md` files omitted; cap 500 with `truncated: true`. Or `os.ReadFile` — regular
   files only, `413 too_large` above 2 MiB.
5. Map to the response DTO; missing target → `404`, unexpected I/O → `500` with a fixed message.

### 5.2 Search

1. Validate `q` (empty → `400 invalid_query`), `page ≥ 1`, `pageSize` default 25, capped at 100.
2. Exec `notesmd-cli search-content <q> --vault <vault> --no-interactive --format json
   --page <p> --page-size <n>`.
3. Decode `{total_results, has_more, results[]}` and map to `{total, hasMore, results[]}`;
   `matchType` derives from the CLI result kind.
4. Non-zero exit, timeout or undecodable output → `500 cli_error` with capped stderr context;
   the vault is already validated, so a missing vault cannot surface here.

### 5.3 Write — create, daily

1. Guards, in order: `Content-Type: application/json`; `X-NotesMD-Web: 1`; if `Origin` is
   present its host must be loopback (`localhost`, `127.0.0.1`, `[::1]`, any port); `Host`
   must be `localhost`, `127.0.0.1`, `[::1]` or the configured bind host. Any failure → `403`.
2. Write flag: off → `403` for both endpoints, UI actions disabled.
3. Resolve the vault (unknown → `404`), then validate body: `name` 1..200 chars, no control
   characters, not absolute, no `..` segment; `content` within the documented cap.
4. Exec `create --vault <v> --content <c> [--append|--overwrite] -- <name>`, or
   `daily --vault <v> --editor --content <c>` with `EDITOR=/bin/true` in the child env so the
   CLI applies its folder/format/template logic without opening a desktop app.
5. Map `201 {ok,vault,name}` / `200 {ok,vault}`; an existing note in `error` mode is left
   unchanged by the CLI and still returns success (no `409` in v1); CLI failure → `500`. The
   UI invalidates `["tree", vault]` after a create.

## 6. Security boundaries

| Boundary | Control | Lives in |
|---|---|---|
| Network exposure | Go binds `127.0.0.1:8787`; nginx terminates TLS `:8092` with LAN/Tailscale ACL and ufw; no public internet | config + nginx |
| Request origin | `Host` allowlist (DNS-rebinding guard) + exact trusted origins; loopback implicit | httpapi middleware |
| CSRF | `X-NotesMD-Web: 1` + JSON content type force a preflight the server never grants | httpapi middleware |
| Filesystem | vault-relative paths only; Clean + `EvalSymlinks` + `Rel` containment; symlinks skipped | vault |
| Writes | opt-in `--allow-write` / `NOTESMD_WEB_ALLOW_WRITE=1`; default read-only | config + httpapi |
| Process | `exec.CommandContext` with argv arrays, never `sh -c`; 10 s timeout; 1 MiB output caps | cli |
| Payload | note ≤ 2 MiB, tree ≤ 500 entries, `pageSize` ≤ 100 | vault/httpapi |
| Rendering | markdown without raw HTML (`react-markdown` + `remark-gfm`); `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` | httpapi + ui |

The strongest assumption is **the private network**: the server has no identity model, so the
nginx ACL, the TLS endpoint and the loopback bind are the security boundary. Any change to the
bind address, a new proxy, or a public DNS name is an architecture change, not a config tweak.
The threat model and the numbered security requirements (SR-1..SR-9) live in
[`docs/security/security-profile.md`](../security/security-profile.md); this table is the
architecture view of the same boundaries.

## 7. Deployment and runtime model

- **Artifact:** one binary, `web/bin/notesmd-web`, built with `-trimpath` and
  `-ldflags "-s -w -X main.version=0.1.0"`; the UI is embedded, so there is no runtime asset
  directory.
- **Build order:** `pnpm install` → `pnpm build` (into `web/ui/dist`) → `go build`. A fresh
  clone keeps `ui/dist/.gitkeep` so the module compiles before the first UI build; the HTTP
  layer returns `503` when `index.html` is missing instead of failing at startup.
- **No shared state:** the server persists nothing. Vaults, default folder, daily format and
  templates stay owned by the CLI registry/`.obsidian/`. Read-only mode writes nothing at all.
- **Isolated demos/tests:** `web/scripts/demo.sh` copies the fixture vault into a temp dir and
  points `XDG_CONFIG_HOME` at a throwaway registry, so neither demos nor tests ever register the
  fixture in the user's real Obsidian config.
- **Process lifetime:** the deployed instance runs as a systemd service
  (`notesmd-web.service`) as the vault owner, with `HOME`/`XDG_CONFIG_HOME` set,
  `ProtectSystem=strict`, a `ReadWritePaths` allowance for the workspace vaults,
  and memory/CPU caps. `SIGINT`/`SIGTERM` → 10 s graceful drain.
- **Reverse proxy:** nginx listens on `:8092` with the local CA, allows
  `192.168.1.0/24` and `100.64.0.0/10`, denies everything else, and proxies to
  `127.0.0.1:8787` preserving `Host`/`Origin`. ufw mirrors the ACL. The exact
  addresses and certificate paths live in the private ops repository; the
  public repo uses placeholders. The exposed instance enables writes by
  explicit operator decision and has **no authentication**.
- **Versions:** the web binary is `0.1.0`, versioned independently of upstream tags
  (`v0.3.x`). The tested baseline is CLI v0.3.9, which carries `search-content --format json
  --page --page-size`; older binaries are unsupported until proven otherwise, and `/api/health`
  reports the detected CLI version so skew is diagnosable.

## 8. Upstream sync model

- Upstream files are byte-for-byte pristine; the fork adds `web/` plus additive tooling/docs.
- Sync: `git fetch upstream && git switch main && git merge --ff-only upstream/main &&
  make -C web test`.
- A conflict inside `web/` is resolved there. A conflict in an upstream file means the golden
  rule was broken and is treated as a defect, not a merge chore.
- The only upstream surface the web depends on: `list-vaults`, `search-content`, `create`,
  `daily`, plus `--version`. A change to those flags or their JSON shape is the real upgrade
  risk; everything else in `cmd/`/`pkg/` can move without touching `web/`.
- Re-tag the fork only after the contract acceptance criteria pass on the merged tree;
  `git diff --stat upstream/main...HEAD` must show no modified upstream file.

## 9. Implementation status (2026-12-02)

**Verified on 2026-12-02.** The overlay is implemented and tested; this section is a
snapshot of the evidence, not a plan.

- **Go API:** `web/cmd/notesmd-web` plus `internal/{config,cli,vault,httpapi}`; all
  endpoints from §3 exist. `gofmt`, `go vet`, `go test ./...` (including the real-CLI
  integration test) and `staticcheck ./...` pass.
- **UI:** React 19 + Vite 8 + Tailwind 4 + TanStack Query v5 under `web/ui`; `pnpm run qa`
  passes (Biome, `tsc -b`, 8 Vitest tests) and `pnpm run build` emits `web/ui/dist`.
- **Binary:** `make -C web build` produces `web/bin/notesmd-web` with the UI embedded;
  `--help` prints usage and the server starts on `127.0.0.1:8787`.
- **Live API smoke:** health, vaults, tree, note, search, create and daily verified against
  a throwaway registry; read-only mode, missing CSRF header, foreign Origin, foreign Host,
  traversal and symlink reads all return the expected 403/400/404.
- **Browser pass:** Playwright with system Chrome exercised tree navigation, note preview,
  search, create, daily note, light/dark and a 390 px mobile viewport with no console errors.
  Evidence and the recipe live in [`docs/testing/index.md`](../testing/index.md).
- **Reverse proxy:** the Go server accepts exact `--trusted-origin` values for the public
  nginx URLs while keeping the Host/Origin guards. nginx TLS `:8092` with LAN/Tailscale ACL
  and matching ufw rules proxies to `127.0.0.1:8787`; verified with health, trusted/untrusted
  Origin, foreign Host and a headless browser pass. Exact addresses live in the private ops
  repository.
- **Regression fixed during the pass:** the API returns `default: ""` when no default vault
  exists; the UI used `??` and treated the vault as unselected. `App.tsx` now falls back with
  `||` and a Vitest regression test covers the empty default.
- **Upstream tree:** untouched. The diff against `upstream/main` adds `web/` and root
  harness/tooling/docs only; no CLI source file is modified.

## 10. Open questions / next

Open questions:

1. **Resolved:** the create/daily content cap is 96 KiB (98304 bytes), below
   Linux `MAX_ARG_STRLEN` (131072); a boundary test covers it.
2. **Resolved:** `409` is not used in v1. The CLI leaves an existing note
   unchanged in `error` mode and exits 0, so the API reports success and the UI
   refetches the tree.
3. **Registry caching.** Resolving `list-vaults` on every request is simple but spawns a process
   per call; a short TTL cache needs an invalidation rule for `add-vault`/`remove-vault`.
4. **`daily` response body.** Returning the resolved note path would let the UI navigate to it;
   that requires structured CLI output the command does not have today.
5. **Done:** the no-import rule is machine-checked by a `go list -deps ./...`
   assertion in `web/scripts/qa.sh`.

v1 non-goals (so they are not designed in accidentally): editing, deleting, moving or renaming
notes; multi-user auth; remote exposure or TLS termination; Obsidian plugin APIs, live sync,
graph or backlinks; parsing or reimplementing the CLI configuration format.
