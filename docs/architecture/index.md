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

Three paths leave the HTTP layer:

- **Read/stream path** (`vault`): vault name resolved once, then confined
  `os.ReadDir`/`os.ReadFile` for trees/notes, or `http.ServeContent` for raw
  attachment previews. No child process per directory or file.
- **Exec path** (`cli`): a short-lived `notesmd-cli` process per search page, per
  create and per daily call. The binary owns registry, default folder,
  daily-note format/template and search semantics.
- **Graph/edit path** (`vault`): a bounded `.md` scan for nodes/links, a basename
  resolver for wiki links, and a confined atomic write for `PUT /note` (the CLI
  normalizer would corrupt literal backslashes, so editing bypasses it).

## 3. HTTP surface and its data source

| Endpoint | Data path | Data source |
|---|---|---|
| `GET /api/health` | exec (best-effort) | `notesmd-cli --version`; failure yields an empty version, not an error |
| `GET /api/vaults` | exec | `list-vaults --json` + `list-vaults --default --path-only` |
| `GET /api/vaults/{vault}/tree` | read | filesystem, confined; dirs, `.md` notes and attachment files |
| `GET /api/vaults/{vault}/note` | read | filesystem, confined, ≤ 2 MiB |
| `GET /api/vaults/{vault}/file` | stream | `http.ServeContent` (Range/HEAD), confined, sandbox CSP for HTML/XML/SVG |
| `GET /api/vaults/{vault}/search` | exec | `search-content --no-interactive --format json --page --page-size` |
| `POST /api/vaults/{vault}/notes` | exec | `create --content [--append|--overwrite] -- <name>` |
| `POST /api/vaults/{vault}/daily` | exec | `daily --editor --content` with `EDITOR=/bin/true` |
| `PUT /api/vaults/{vault}/note` | write | confined atomic rewrite of an existing `.md` (2 MiB) |
| `GET /api/vaults/{vault}/graph` | scan | bounded `.md` link graph (2000 nodes/5000 links) |
| `GET /api/vaults/{vault}/resolve` | scan | exact-path/basename wiki target resolution |

`list-vaults` accepts `--json` **or** `--path-only` (mutually exclusive), so reading the
registry and the default vault takes two execs. Errors use one envelope,
`{"error":{"code","message"}}`, and statuses 400, 403, 404, 413, 500 and 503.

## 4. Components and responsibilities

| Component | Path | Responsibility |
|---|---|---|
| Entrypoint | `web/cmd/notesmd-web` | flags, composition root, `http.Server`, graceful shutdown (10 s) |
| Config | `web/internal/config` | flag/env resolution for `--addr`, `--cli`, `--allow-write` |
| CLI adapter | `web/internal/cli` | argv construction, 10 s timeout, 1 MiB stdout/stderr caps, JSON decode, error classification |
| Vault service | `web/internal/vault` | registry guard, confinement, tree/file/note reads, note write, graph scan and wiki resolve |
| HTTP layer | `web/internal/httpapi` | routing, guards, DTOs, raw file streaming, update/graph, SPA + 503 |
| Embedded UI | `web/embed.go`, `web/ui` | `//go:embed all:ui/dist`; React 19 + Vite + Tailwind 4 + TanStack Query v5 |
| URL layer | `web/ui/src/lib/routes.ts`, `use-route-navigation.ts` | canonical routes, encoding, back/forward, redirects |
| Markdown UI | `web/ui/src/components/Markdown*` | GFM, Mermaid, wiki/relative links, image/video/audio, highlight |
| File UI | `web/ui/src/components/previews/*` | syntax-highlighted code/data, HTML Preview/Source, unified CSV/TSV/XLSX table viewer, DOCX/PDF/media, width + overflow |
| Editor UI | `web/ui/src/components/NoteEditor` | lazy `@uiw/react-md-editor`, 2 MiB, atomic PUT |
| Graph UI | `web/ui/src/components/Graph*`, `lib/brain-scene.ts` | 3D radiography brain (lazy Three.js), filters/search, accessible node list, 2D fallback |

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
4. `os.ReadDir` — directories before notes/files, then case-insensitive by name; dotfiles and
   symlinks omitted; every regular non-dot file is listed (`type: "note"` for `.md`, `type:
   "file"` otherwise); cap 500 with `truncated: true`. `os.ReadFile` for `.md` — regular files
   only, `413 too_large` above 2 MiB.
5. Raw files: the same confinement, `Stat` before `Open` (FIFOs refused), then
   `http.ServeContent` for Range/HEAD, content type/CSP headers and a streaming body.
6. Map to the response DTO; missing target → `404`, unexpected I/O → `500` with a fixed message.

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
   UI invalidates `["tree", vault]` and `["graph", vault]` after a create/daily.

### 5.4 Edit and graph

1. `PUT /note` requires the same guards and an existing `.md` regular file; content is capped
   at 2 MiB (body 4 MiB) and written by `vault.WriteNote` with a confined temp file, fsync,
   mode preservation and rename. It deliberately bypasses the CLI `NormalizeContent` so
   `\n`, `\t`, `\\` sequences survive byte-for-byte.
2. `GET /graph` walks `.md` files (2 MiB per file, context checks), extracts wiki and Markdown
   links, resolves them to existing ids, dedupes edges and caps at 2000 nodes/5000 links.
3. `GET /resolve` short-circuits an exact path with one confined `Stat`, then falls back to a
   case-insensitive basename scan (shortest path wins).

## 6. Security boundaries

| Boundary | Control | Lives in |
|---|---|---|
| Network exposure | Go binds `127.0.0.1:8787`; nginx terminates TLS `:8092` with LAN/Tailscale ACL and ufw; no public internet | config + nginx |
| Request origin | `Host` allowlist (DNS-rebinding guard) + exact trusted origins; loopback implicit | httpapi middleware |
| CSRF | `X-NotesMD-Web: 1` + JSON content type force a preflight the server never grants | httpapi middleware |
| Filesystem | vault-relative paths only; Clean + `EvalSymlinks` + `Rel` containment; symlinks/dot segments refused | vault |
| Raw files | `ServeContent` Range/HEAD; explicit content type; CSP `sandbox` for HTML/XHTML/XML/SVG; XFO removed only for successful file payloads | vault + httpapi |
| Writes | opt-in `--allow-write`; create/daily via CLI; `PUT` uses a confined atomic temp+rename (2 MiB) | config + vault + httpapi |
| Process | `exec.CommandContext` with argv arrays, never `sh -c`; 10 s timeout; 1 MiB output caps | cli |
| Payload | note/file/edit ≤ 2 MiB; tree ≤ 500 entries; `pageSize` ≤ 100; graph ≤ 2000 nodes/5000 links | vault/httpapi |
| Rendering | markdown without raw HTML; editor preview skips HTML; file frames sandboxed; `nosniff`, `X-Frame-Options: DENY` on API, `Referrer-Policy: no-referrer` | httpapi + ui |

The strongest assumption is **the private network**: the server has no identity model, so the
nginx ACL, the TLS endpoint and the loopback bind are the security boundary. Any change to the
bind address, a new proxy, or a public DNS name is an architecture change, not a config tweak.
The threat model and the numbered security requirements (SR-1..SR-13) live in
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

## 7.1 URL model

- React Router 7 drives one `AppShell`; `lib/routes.ts` owns parsing/building.
- Routes: `/v/:vault`, `/v/:vault/browse/<path>`, `/note/<path>`, `/file/<path>`,
  `/search?q=&page=`, `/graph`.
- Path segments are percent-encoded and decoded once; the URL is the single
  source of truth (no duplicate navigation state).
- `/` and unknown vaults do one `replace` to the default vault, preserving
  note/file/search sub-routes. Root is canonical as `/v/:vault`; graph close
  restores the covered view with `replace`; identical navigation is a no-op.
- The Go SPA fallback serves `index.html` for `/v/...`, so deep links work behind
  nginx and Vite.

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

## 9. Implementation status (2026-12-03)

**Verified on 2026-12-03.** The overlay is implemented and tested; this section is a
snapshot of the evidence, not a plan.

- **Go API:** `web/cmd/notesmd-web` plus `internal/{config,cli,vault,httpapi}`; all
  endpoints from §3 exist. `gofmt`, `go vet`, `go test ./...` (including the real-CLI
  integration test) and `staticcheck ./...` pass.
- **UI:** React 19 + Vite 8 + Tailwind 4 + TanStack Query v5 under `web/ui`; `pnpm run qa`
  passes (Biome, `tsc -b`, **281 Vitest tests**) and `pnpm run build` emits `web/ui/dist`.
  Mermaid, the editor, the force graph and document converters are lazy chunks.
- **Rich previews:** Mermaid, wiki/relative links, image/video/audio embeds, PDF/HTML/DOCX/
  XLSX/CSV/TXT viewers, search highlighting, direct Markdown editing and the neuron graph
  (filters/search/accessible node list) are implemented per `web-rich-preview.md`.
- **URL navigation:** every view is addressable (`/v/:vault/...`), deep links and
  browser back/forward restore folder/note/file/search/graph; the root/unknown-vault
  redirect is one `replace`.
- **3D graph:** lazy `react-force-graph-3d` radiography brain (procedural shell, neuron
  sprites, synapse links/particles) with a persisted 3D/2D toggle, error-boundary fallback,
  filters/search/#tag, accessible node list and reduced-motion support.
- **File previews:** lazy highlight.js code/data grammars (JSON/YAML/XML/TOML/JS/TS/Go/…),
  HTML Source tab, CSV/TSV sharing the XLSX sheet/table viewer, persisted Narrow/Wide/Full
  width and horizontally scrolling tables.
- **Binary:** `make -C web build` produces `web/bin/notesmd-web` with the UI embedded;
  `--help` prints usage and the server starts on `127.0.0.1:8787`.
- **Live API smoke:** health, vaults, tree (notes/files), note, raw file/range, search,
  create, daily, update, graph and resolve verified against a throwaway registry; read-only
  mode, missing CSRF header, foreign Origin, foreign Host, traversal, symlink and XHTML
  sandbox checks all behave as specified.
- **Browser pass:** Playwright exercised the rich note (Mermaid, wiki links, image, video,
  audio), search highlight, HTML sandbox, PDF/DOCX/XLSX/CSV/TXT previews, editor save and the
  neuron graph filters, with only the expected sandboxed-script console message.
  Evidence: [`docs/testing/index.md`](../testing/index.md).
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
6. **Asset resolution.** Relative images resolve against the note directory;
   vault-wide attachment folders (`attachments/`) need an asset resolver or a
   documented convention.
7. **Legacy binary documents.** `.doc`/`.xls` are download-only; OOXML
   (`.docx`/`.xlsx`) is the supported conversion path.
8. **Graph state.** Folder/tag/search filters are URL-addressable at the graph route;
   individual filter values remain in-memory (deep-linking a filter would need query
   parameters).
9. **Spreadsheet fidelity.** `read-excel-file` renders values, not formulas,
   charts or formatting; unsupported sheets fall back to download.

Non-goals for the current phase (do not design in accidentally): deleting,
moving or renaming notes; multi-user authentication; public-internet exposure;
Obsidian plugin APIs, live sync or backlinks; parsing or reimplementing the CLI
configuration format.
