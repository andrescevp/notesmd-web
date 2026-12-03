# Dev harness setup report — notesmd-web

Date: 2026-12-02.
Host: `ubuntu` (Jetson Orin Nano, Ubuntu 22.04, aarch64).
Repository: `https://github.com/andrescevp/notesmd-web` at `7266b55` + the
web overlay.

## Harness installation

- Plugin: `dev-harness-skills` **v0.14.1**, project scope.
- Plugin directory: `.opencode/plugins/dev-harness-skills/` (managed copy; do
  not hand-edit).
- Config: `opencode.jsonc` with `mcp.servers.dh` pinned to
  `github:andrescevp/development-harness#v0.14.1`, `protocol: 2026-07-28`,
  `timeout.startup: 300000`.
- `dev-harness status --project --mcp-package=...` reports
  `state: managed-current`, `mcp.status: matching`, no issues.
- **Restart OpenCode** to load the `dh-*` skills/agents into the session; the
  setup steps below were executed from the installed skill while the server was
  still running. The MCP entry itself is wired for the next start.

## System tool audit

| Tool | Required | Detected | Status |
|---|---|---|---|
| Chrome | yes | Google Chrome 158.0.8127.88 | present |
| uv | yes | 0.13.10 | present |
| nvm | yes | `~/.nvm/nvm.sh` | present (shell function) |
| osv-scanner | yes | 2.7.1 | present |
| docker | yes | 29.10.1 | present |
| jq | yes | 1.6 | present |
| xq | yes | 1.5.1 | present |
| yq | yes | 4.54.3 | present |
| code-graph-rag (`cgr`) | yes | 0.7.180 | present |
| obsidian | optional | 2026-12-02 build | present |
| notesmd-cli | optional | v0.3.9 | present (core dependency) |
| Go | project | 1.27.4 (installed this session) | present |
| pre-commit | project | 4.7.0 (installed this session) | present |
| staticcheck | project | 2026.2.2 (installed this session) | present |
| govulncheck | project | v1.10.0 (installed this session) | present |
| golangci-lint | optional | not installed | upstream config left untouched; staticcheck is the web linter |
| jscpd | optional | not installed | `pnpm dlx jscpd` on demand |
| semgrep | optional | not installed | Docker image on demand; not in the fast gate |
| phpenv | optional | absent | not applicable |

## User-level integrations (user decision)

| Integration | Status |
|---|---|
| chrome-devtools MCP | available in the global OpenCode config; used for the UI browser pass |
| Playwright MCP | not enabled; Vitest covers component tests, browser pass uses Chrome DevTools |
| mobile-mcp | not applicable |
| opencode-rules | not added to this project; `AGENTS.md` plus `code-rules/` can be added later |

## Project-level gates

- `web/scripts/qa.sh` (fast/full) and `web/Makefile`.
- `.pre-commit-config.yaml` with gofmt, `go vet`, `go test`, biome and tsc
  hooks; installed into `.git/hooks/pre-commit`.
- `opencode.jsonc` with the `dh` MCP server.
- `WORKSPACE.md` (single mixed repo; packages `cli`, `web-server`, `web-ui`).
- `WORKTREE_LIFECYCLE.md` (worktrees under `../notesmd-web-worktrees/<slug>`).
- `docs/security/security-profile.md` + `standards.selection.md`.
- `docs/architecture/index.md` + first ADR (written in parallel).
- `AGENTS.md` with the Dev Harness section and the upstream-merge policy.
- `docs/specs/web-mvp.md` as the binding HTTP/UI contract.

## Code graph

`cgr` 0.7.180 (SQLite backend) is installed and the expected languages (Go,
TypeScript/TSX) are detected, but indexing is **blocked** by an upstream SQLite
executor error (`VIEWs and/or subqueries nested too deep`). It reproduces on a
clean isolated `CGR_HOME`, with the full repo and with `web/` only. The shared
`~/.cgr` state was not reset. Use `dh-explore`/`rg` until the tool is upgraded;
details and the safe retry procedure are in
[`code-graph.md`](code-graph.md).

## Deployment (2026-12-02)

- **nginx**: TLS `:8092` with the local Jetson CA, ACL `192.168.1.0/24` +
  `100.64.0.0/10`, proxy to `127.0.0.1:8787`, `Host`/`Origin` preserved.
- **systemd**: `notesmd-web.service` as the vault owner, `--allow-write` and
  exact `--trusted-origin` entries, `ProtectSystem=strict` + workspace
  `ReadWritePaths`, memory/CPU caps, restart on failure.
- **ufw**: `8092/tcp` allowed on the LAN interface for `192.168.1.0/24` and on
  `tailscale0`; no public exposure.
- **Access**: LAN and Tailscale only, **no authentication**; writes enabled by
  explicit operator decision. Exact addresses/unit/vhost are recorded in the
  private `jetson-nano-server` repository.
- **Verification**: TLS health on both addresses, trusted-origin POST returns
  404 for a missing vault (not 403), untrusted Origin returns 403, browser pass
  through nginx, `systemctl status notesmd-web` active.

## Rich preview phase (2026-12-03)

- Backend: tree attachments, raw file streaming (Range/HEAD, sandbox CSP), direct
  atomic `PUT /note` (2 MiB, byte-exact), graph scan (2000/5000 caps) and wiki
  resolve; 130 Go tests.
- UI: `MarkdownView` (Mermaid/links/media/highlight), file viewers (PDF/HTML/
  DOCX/XLSX/CSV/TXT/media), lazy `@uiw/react-md-editor`, neuron graph with
  filters/search/accessible node list; 167 Vitest tests.
- `make -C web qa-full` green; `katex` pinned to 0.18.10 via
  `pnpm-workspace.yaml` to clear the Mermaid transitive advisory.
- Browser pass: rich note, Mermaid, media, wiki links, highlight, HTML sandbox,
  PDF/DOCX/XLSX/CSV/TXT, editor save, graph filters/`#graph`/node list.
  Evidence in `docs/testing/screenshots/2026-12-03/`.
- `cgr` remains blocked by its SQLite executor; see `code-graph.md`.

## URL / 3D phase (2026-12-03)

- URL-driven navigation with React Router: vault/folder/note/file/search/graph
  routes, deep links, back/forward, canonical root, one replace for missing/
  unknown vault, graph close replace.
- 3D radiography graph: lazy `react-force-graph-3d` + `three`, procedural brain
  shell, neuron sprites/synapses/particles, persisted 3D/2D toggle and
  error-boundary fallback; WebGL probe releases contexts; per-sprite textures.
- Tests: 249 Vitest (30 files) + 130 Go; `qa-full` clean.
- Playwright + SwiftShader: URL history, deep link, 3D canvas, toggle and
  close/back behavior verified.
- Evidence: `docs/testing/screenshots/2026-12-03/graph-3d.png`.

## Code preview / table width phase (2026-12-03)

- Lazy `highlight.js` grammars for code/data files (JSON/YAML/XML/HTML source/
  TOML/JS/TS/Go/Python/CSS/SQL/…), with a 200k display cap and download fallback.
- HTML Preview/Source tabs; CSV/TSV now share the XLSX sheet/table viewer.
- Persisted Narrow/Wide/Full preview width; tables keep content width and scroll
  horizontally instead of compressing.
- Tests: 281 Vitest (39 files) + 130 Go; `qa-full` clean; browser pass with
  code fixtures, width persistence and a 28-column wide CSV.
- Evidence: `docs/testing/screenshots/2026-12-03/code-{json,wide-table}.png`.

## Checklist

- [x] Step 1: required system tools present (versions above)
- [x] Step 2: user-level integrations verified; optional ones recorded as user
      decisions
- [x] Step 3: hooks installed, QA gate wired, `dh` MCP wired and verified
- [x] Step 3 anchor: repo root is the workspace root; no `DH_WORKSPACE_ROOT`
      override; plan root is `docs/plans`
- [~] Step 3.5: code graph **blocked** by the cgr SQLite executor; documented
      in `docs/setup/code-graph.md` (not indexed; shared state untouched)
- [x] Step 4: architecture directory + docs delegated to the architecture agent
- [x] Step 5: `AGENTS.md` carries the harness directives
- [x] Report produced (this file)

## Known deviations

- The `dh-setup` skill was executed from the installed `SKILL.md` instead of
  the skill tool because OpenCode loads plugins at startup; a restart is needed
  for the skill to appear in the picker.
- `golangci-lint` was intentionally not installed: upstream ships
  `.golangci.yml` for the CLI, and the web module uses `staticcheck` + `go vet`
  to avoid a second, conflicting lint configuration.
- `cgr` indexing is blocked by an upstream SQLite executor error, not by this
  repository; the retry procedure is in `docs/setup/code-graph.md`.
