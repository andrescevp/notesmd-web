# Security profile — notesmd-web

Status: rich-preview phase (v2).
Owner: andrescevp.
Last reviewed: 2026-12-03.

## 1. System and scope

`notesmd-web` is a local web interface for Obsidian vaults. A single Go binary
serves an embedded React SPA and exposes a JSON API. The binary always binds
loopback; in the deployed setup nginx terminates TLS on port 8092, restricts
source ranges to the LAN and Tailscale, and proxies to `127.0.0.1:8787`.

The binary reads vault trees and notes, streams any confined vault file for
preview, updates existing Markdown notes atomically, builds a bounded link graph,
and executes `notesmd-cli` for search, create and daily notes. The React UI is
URL-driven (React Router) and renders the graph with a lazy Three.js canvas and
a 2D fallback. The exposed instance has **writes enabled** by explicit operator
decision (`--allow-write`) and **no authentication**; the nginx ACL, TLS and the
loopback bind are the security boundary.

In scope: the nginx TLS reverse proxy and ACL, the Go server, the React UI, the
exec boundary to `notesmd-cli`, the vault filesystem boundary, and the
build/supply chain of both modules.

Out of scope: Obsidian itself, the upstream CLI internals, the operating
system, and public-internet exposure (LAN/Tailscale only).

## 2. Assets

| Asset | Sensitivity | Where it lives |
|---|---|---|
| Note contents | High (personal/private) | Vault filesystem, API responses, browser DOM |
| Attachments and documents | High (personal/private) | Vault filesystem, raw file stream, client parsers |
| Link graph | Medium | Backend scan, JSON API, canvas |
| Vault paths and names | Medium | CLI registry, API responses, logs |
| CLI binary and command surface | High (executed) | `/usr/local/bin/notesmd-cli` |
| Web bundle and API | Medium | Embedded in the binary |
| Build dependencies | Medium | Go module cache, pnpm store |

## 3. Trust boundaries and data flows

1. **Browser → nginx** (TLS, port 8092, ACL for LAN `192.168.1.0/24` and
   Tailscale `100.64.0.0/10`; ufw mirrors the ACL).
2. **nginx → Go API** (HTTP on `127.0.0.1:8787`, `Host`/`Origin` preserved).
3. **Go API → notesmd-cli** (`os/exec`, argument arrays, 10 s timeout).
4. **Go API → vault filesystem** (path-confined reads, raw file streaming and
   confined atomic note updates; symlinks/dot segments refused).
5. **Browser → client-side document parsers** (DOCX/XLSX/CSV in the tab;
   DOMPurify for generated HTML).
6. **Build → binary** (Vite bundle embedded with `go:embed`).

## 4. Threat model (STRIDE, abbreviated)

| Threat | Vector | Control |
|---|---|---|
| Spoofing | Any LAN/Tailscale client reaching nginx, or any local process | nginx ACL + ufw; Go loopback bind; trusted `Host`/`Origin` list; no wildcard origins |
| Tampering | Cross-site POST to create notes | Writes require `X-NotesMD-Web: 1` + JSON content type; `Origin` must be loopback or exactly trusted; writes enabled only by explicit `--allow-write` |
| Repudiation | No audit trail | Structured request logs (method, path, status); no note content in logs |
| Information disclosure | Path traversal, symlink escape, DNS rebinding | `EvalSymlinks` + `filepath.Rel` confinement; symlinks/dot segments refused; Host allowlist; file types served with explicit content type |
| Denial of service | Huge note/vault/search, slow CLI, giant graph, GPU-heavy 3D | 2 MiB note/edit cap, 96 KiB create/daily, 1 MiB CLI output, 500-entry tree, 2000 nodes/5000 links graph, 10 s CLI timeout, 100-result search, 3D lazy/dense budget + 2D fallback |
| URL handling | Hand-edited deep links, redirects, encoded segments | Pure parser/builders, single decode, one `replace` for missing/unknown vault, no external redirect target, page clamp |
| 3D renderer | WebGL/Three.js chunk, GPU/memory exhaustion | Lazy chunk, 2000-node cap, dense mode, reduced motion, error boundary + 2D fallback; no external assets |
| Elevation of privilege | Command injection via note name/content | No shell; `exec.CommandContext` with argument arrays; `--` separator; CLI validates paths; edits use confined atomic writes |
| XSS | Markdown raw HTML, malicious HTML/SVG/XML, DOCX/XLSX conversion, code highlighting | `react-markdown` without raw HTML; editor preview skips raw HTML; HTML/XHTML/XML/SVG file responses get CSP `sandbox` + sandboxed iframe; HTML Source and code previews render escaped highlight.js token spans, not user HTML; DOMPurify on client conversion; no `dangerouslySetInnerHTML` for user text |
| Malicious document parsing | Huge/complex DOCX/XLSX/CSV in the tab | Lazy parsers, 50 MiB conversion guard, row/column caps, DOMPurify; unsupported/failed files fall back to download |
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
- **SR-10** Raw file streaming is path-confined; `text/html`,
  `application/xhtml+xml`, `image/svg+xml` and any `+xml` get
  `Content-Security-Policy: sandbox`; `X-Frame-Options` is removed only for a
  successful file payload so PDF/HTML iframes work. Error responses keep `DENY`.
- **SR-11** `PUT /note` updates only an existing `.md` regular file, with a
  confined temp-file + fsync + rename, original mode, 2 MiB content / 4 MiB body
  caps. It bypasses CLI normalization intentionally and must preserve bytes.
- **SR-12** Graph scans are bounded (2 MiB per file, 2000 nodes, 5000 links),
  context-aware and skip unreadable directories.
- **SR-13** Client-side document conversion is lazy, guarded at 50 MiB, capped in
  rows/columns, and sanitized with DOMPurify; unsupported files use download.
- **SR-14** Navigation is URL-driven with a pure parser/builder, single decode,
  canonical root, one `replace` for missing/unknown vault and no external
  redirect target; identical navigation is a no-op.
- **SR-15** The 3D graph is lazy, capped and dense-budgeted, with a persisted
  2D toggle and an error-boundary fallback; it loads no external assets and
  disables HTML tooltips.
- **SR-16** Code/data previews use highlight.js on escaped source (no user HTML),
  cap display at 200k characters and keep the 50 MiB fetch guard; HTML Source is
  code, never executed; tables render React nodes with bounded rows/columns and
  horizontal scrolling.

## 6. Verification

- `make -C web qa` (gofmt, vet, staticcheck, Go tests, biome, tsc, Vitest).
- `make -C web qa-full` (adds `govulncheck`, `osv-scanner`, production build).
- Manual negative checks: `..` path, absolute path, symlink, writes disabled,
  missing CSRF header, foreign Host header, foreign Origin.
- File/preview checks: `.xhtml`/`.xml`/`.svg` carry `CSP: sandbox`; a successful
  PDF/HTML file response has no `X-Frame-Options`; error responses keep `DENY`;
  Range/HEAD work; DOCX/XLSX/CSV conversion is sanitized and capped.
- Edit checks: literal `\n`/`\\`/`\t` survive a save; atomic temp files are
  cleaned; 2 MiB accepted / +1 rejected; missing/non-`.md`/symlink paths refused.
- Graph checks: 2000/5000 caps, `truncated`, unresolved links dropped, code
  fences ignored, unreadable directories skipped.
- URL/3D checks: deep-link reload, back/forward across note/file/folder/search/
  graph, root/unknown-vault `replace`, graph close does not reopen on Back;
  3D renders under WebGL and falls back to 2D with WebGL disabled or a forced
  toggle.
- Code/table checks: JSON/YAML/XML/HTML source tokens, HTML Preview/Source,
  CSV/TSV/XLSX shared table, width persistence, wide table `scrollWidth >
  clientWidth`, 200k code cap.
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
- **Client-side document parsing.** DOCX/XLSX/CSV are parsed in the browser.
  A malicious or huge file can stall a tab or produce imperfect layout; the
  50 MiB guard, caps, lazy loading and DOMPurify bound it, and unsupported files
  fall back to download.
- **Mermaid trust.** Diagram SVG is generated by Mermaid with
  `securityLevel: "strict"` and inserted after sanitization; a Mermaid
  vulnerability would affect note rendering until upgraded.
- **Graph best effort.** Aliases, embeds and unresolved links are simplified;
  the node/link caps are surfaced as `truncated`, so the view must not imply a
  complete graph when capped.
- **Larger edit surface.** Editing accepts 2 MiB and writes directly; the atomic
  write, byte-preservation and 2 MiB boundary are tested as security controls.
- **3D graph trust.** Three.js and the force engine are local, lazy chunks; no
  external assets or textures are fetched. A WebGL crash is contained by the
  error boundary/2D fallback, but software rendering can be slow on the Jetson.
- **URL model.** Hand-edited or malformed URLs are parsed defensively; unknown
  routes render the browse root without rewriting (documented). Path segments
  are not allowed to escape the vault by the backend even if a URL is crafted.
- **Highlight.js trust.** Code highlighting inserts token HTML generated by
  highlight.js from escaped source; the dependency is lazy and audited by
  `osv-scanner`. A highlighter vulnerability would affect code preview until
  upgraded, but it cannot execute note content.
- **No rate limiting.** Timeouts, body caps and the ACL bound abuse; a
  rate-limit layer is a follow-up if the exposure grows.
