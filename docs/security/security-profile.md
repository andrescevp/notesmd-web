# Security profile — notesmd-web

Status: initial profile (v1 MVP).
Owner: andrescevp.
Last reviewed: 2026-12-02.

## 1. System and scope

`notesmd-web` is a local web interface for Obsidian vaults. A single Go binary
serves an embedded React SPA and exposes a JSON API on loopback. The binary
executes the `notesmd-cli` command for search and writes, and reads vault files
directly for tree and note preview.

In scope: the Go server, the React UI, the exec boundary to `notesmd-cli`, the
vault filesystem boundary, and the build/supply chain of both modules.

Out of scope: Obsidian itself, the upstream CLI internals, the operating
system, and any remote deployment (not supported in v1).

## 2. Assets

| Asset | Sensitivity | Where it lives |
|---|---|---|
| Note contents | High (personal/private) | Vault filesystem, API responses, browser DOM |
| Vault paths and names | Medium | CLI registry, API responses, logs |
| CLI binary and command surface | High (executed) | `/usr/local/bin/notesmd-cli` |
| Web bundle and API | Medium | Embedded in the binary |
| Build dependencies | Medium | Go module cache, pnpm store |

## 3. Trust boundaries and data flows

1. **Browser → Go API** (loopback HTTP, no authentication).
2. **Go API → notesmd-cli** (`os/exec`, argument arrays, 10 s timeout).
3. **Go API → vault filesystem** (path-confined reads; writes only through the
   CLI and only with `--allow-write`).
4. **Build → binary** (Vite bundle embedded with `go:embed`).

## 4. Threat model (STRIDE, abbreviated)

| Threat | Vector | Control |
|---|---|---|
| Spoofing | Any local process calls the API | Loopback bind; no remote exposure; no auth by design (single-user) |
| Tampering | Cross-site POST to create notes | Writes require `X-NotesMD-Web: 1` + JSON content type; `Origin` must match `Host`; writes off by default |
| Repudiation | No audit trail | Structured request logs (method, path, status); no note content in logs |
| Information disclosure | Path traversal, symlink escape, DNS rebinding | `EvalSymlinks` + `filepath.Rel` confinement; symlinks skipped; Host allowlist; `.md` only |
| Denial of service | Huge note/vault/search, slow CLI | 2 MiB note cap, 96 KiB write content, 1 MiB CLI output cap, 500-entry tree cap, 10 s CLI timeout, 100-result search cap |
| Elevation of privilege | Command injection via note name/content | No shell; `exec.CommandContext` with argument arrays; `--` separator; CLI validates paths |
| XSS | Markdown with raw HTML | `react-markdown` without `rehype-raw`; CSP-friendly build; React escapes text |
| Supply chain | Malicious dependency or binary | Go stdlib-only server; lockfile for UI; `osv-scanner`, `govulncheck` in `qa-full`; `v0.14.1` harness pinned |

## 5. Security requirements (v1)

- **SR-1** Bind `127.0.0.1` by default; refuse to start with a non-loopback
  address unless the operator passes an explicit flag (future).
- **SR-2** Writes disabled unless `--allow-write` / `NOTESMD_WEB_ALLOW_WRITE=1`.
- **SR-3** Every vault path is resolved against the registry root and rejected
  on escape, absolute path, `..`, or symlink.
- **SR-4** CLI execution uses argument arrays, a context timeout and capped
  output; no shell, no user-controlled executable path beyond `--cli`.
- **SR-5** Write requests require `Content-Type: application/json`,
  `X-NotesMD-Web: 1`, and a loopback `Origin` when present (`localhost`,
  `127.0.0.1`, `[::1]`).
- **SR-6** Response headers: `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`.
- **SR-7** Note preview must not render raw HTML.
- **SR-8** No secrets in the repository; the CLI registry is read at runtime.

## 6. Verification

- `make -C web qa` (gofmt, vet, staticcheck, Go tests, biome, tsc, Vitest).
- `make -C web qa-full` (adds `govulncheck`, `osv-scanner`, production build).
- Manual negative checks: `..` path, absolute path, symlink, writes disabled,
  missing CSRF header, foreign Host header, foreign Origin.
- A `dh-security-audit` pass is recommended before any remote exposure.

## 7. Accepted residual risks

- Any local user/process that can reach `127.0.0.1:8787` can read registered
  vaults. This is the single-user desktop model; do not run it on a shared
  host without OS-level access control.
- The CLI binary is trusted; a compromised `notesmd-cli` can do anything the
  user can. Verify the binary origin when installing it.
- No rate limiting in v1; the loopback boundary and timeouts bound abuse.
