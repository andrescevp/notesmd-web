# Security profile — notesmd-web

Status: initial profile (v1 MVP).
Owner: andrescevp.
Last reviewed: 2026-12-02.

## 1. System and scope

`notesmd-web` is a local web interface for Obsidian vaults. A single Go binary
serves an embedded React SPA and exposes a JSON API. The binary always binds
loopback; in the deployed setup nginx terminates TLS on port 8092, restricts
source ranges to the LAN and Tailscale, and proxies to `127.0.0.1:8787`.

The binary reads vault trees and notes directly and executes `notesmd-cli` for
search and writes. The exposed instance has **writes enabled** by explicit
operator decision (`--allow-write`) and **no authentication**; the nginx ACL,
TLS and the loopback bind are the security boundary.

In scope: the nginx TLS reverse proxy and ACL, the Go server, the React UI, the
exec boundary to `notesmd-cli`, the vault filesystem boundary, and the
build/supply chain of both modules.

Out of scope: Obsidian itself, the upstream CLI internals, the operating
system, and public-internet exposure (LAN/Tailscale only).

## 2. Assets

| Asset | Sensitivity | Where it lives |
|---|---|---|
| Note contents | High (personal/private) | Vault filesystem, API responses, browser DOM |
| Vault paths and names | Medium | CLI registry, API responses, logs |
| CLI binary and command surface | High (executed) | `/usr/local/bin/notesmd-cli` |
| Web bundle and API | Medium | Embedded in the binary |
| Build dependencies | Medium | Go module cache, pnpm store |

## 3. Trust boundaries and data flows

1. **Browser → nginx** (TLS, port 8092, ACL for LAN `192.168.1.0/24` and
   Tailscale `100.64.0.0/10`; ufw mirrors the ACL).
2. **nginx → Go API** (HTTP on `127.0.0.1:8787`, `Host`/`Origin` preserved).
3. **Go API → notesmd-cli** (`os/exec`, argument arrays, 10 s timeout).
4. **Go API → vault filesystem** (path-confined reads; writes only through the
   CLI and only with `--allow-write`).
5. **Build → binary** (Vite bundle embedded with `go:embed`).

## 4. Threat model (STRIDE, abbreviated)

| Threat | Vector | Control |
|---|---|---|
| Spoofing | Any LAN/Tailscale client reaching nginx, or any local process | nginx ACL + ufw; Go loopback bind; trusted `Host`/`Origin` list; no wildcard origins |
| Tampering | Cross-site POST to create notes | Writes require `X-NotesMD-Web: 1` + JSON content type; `Origin` must be loopback or exactly trusted; writes enabled only by explicit `--allow-write` |
| Repudiation | No audit trail | Structured request logs (method, path, status); no note content in logs |
| Information disclosure | Path traversal, symlink escape, DNS rebinding | `EvalSymlinks` + `filepath.Rel` confinement; symlinks skipped; Host allowlist; `.md` only |
| Denial of service | Huge note/vault/search, slow CLI | 2 MiB note cap, 96 KiB write content, 1 MiB CLI output cap, 500-entry tree cap, 10 s CLI timeout, 100-result search cap |
| Elevation of privilege | Command injection via note name/content | No shell; `exec.CommandContext` with argument arrays; `--` separator; CLI validates paths |
| XSS | Markdown with raw HTML | `react-markdown` without `rehype-raw`; CSP-friendly build; React escapes text |
| Supply chain | Malicious dependency or binary | Go stdlib-only server; lockfile for UI; `osv-scanner`, `govulncheck` in `qa-full`; `v0.14.1` harness pinned |

## 5. Security requirements (v1)

- **SR-1** The Go server binds `127.0.0.1`; nginx is the only external
  listener. It terminates TLS, restricts LAN/Tailscale source ranges and is
  mirrored by ufw.
- **SR-2** Writes are disabled by default; the exposed instance enables them
  only by explicit operator decision (`--allow-write`).
- **SR-3** Every vault path is resolved against the registry root and rejected
  on escape, absolute path, `..`, or symlink.
- **SR-4** CLI execution uses argument arrays, a context timeout and capped
  output; no shell, no user-controlled executable path beyond `--cli`.
- **SR-5** Write requests require `Content-Type: application/json`,
  `X-NotesMD-Web: 1`, and an `Origin` that is loopback or exactly matches a
  configured trusted origin. No wildcards or suffix matching.
- **SR-6** Response headers: `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`.
- **SR-7** Note preview must not render raw HTML.
- **SR-8** No secrets in the repository; the CLI registry is read at runtime.
- **SR-9** The reverse proxy must preserve the public `Host`/`Origin`; the
  trusted-origin list is exact and is updated when a hostname/port changes.

## 6. Verification

- `make -C web qa` (gofmt, vet, staticcheck, Go tests, biome, tsc, Vitest).
- `make -C web qa-full` (adds `govulncheck`, `osv-scanner`, production build).
- Manual negative checks: `..` path, absolute path, symlink, writes disabled,
  missing CSRF header, foreign Host header, foreign Origin.
- Reverse-proxy checks: `curl --cacert <ca> https://<host>:8092/api/health`,
  a trusted `Origin` POST (expects 404 for a missing vault, not 403), an
  untrusted `Origin` (403), and a source outside the nginx ACL (connection is
  refused). Actual hosts/addrs live in the private ops repository.
- A `dh-security-audit` pass is recommended before adding authentication,
  remote users or a public DNS name.

## 7. Accepted residual risks

- **No authentication.** Any peer that can reach nginx within the LAN/Tailscale
  ACL can read **and write** every registered vault. This is the operator's
  explicit decision for a trusted private network; do not add a public DNS
  name or port-forward without an authentication layer.
- **TLS trust.** The deployment uses the local Jetson CA; clients must install
  `/etc/ssl/jetson-ca/ca.crt` or accept the warning. Do not disable
  verification in automation.
- **Proxy trust.** nginx must preserve `Host`/`Origin`; a proxy that rewrites
  them blindly would weaken the guards. The trusted-origin list is exact and
  must be updated when the public hostname/port changes.
- **CLI trust.** The `notesmd-cli` binary is trusted; a compromised binary can
  do anything the service user can. Verify its origin.
- **Local processes.** Any local process that can reach `127.0.0.1:8787` can
  read registered vaults; the OS account boundary is the control.
- **No rate limiting.** Timeouts, body caps and the ACL bound abuse; a
  rate-limit layer is a follow-up if the exposure grows.
