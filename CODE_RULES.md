# Code rules — notesmd-web

These rules extend `AGENTS.md` and bind every change under `web/`.

## Repository

- Upstream CLI files are read-only. Product changes are additive under `web/`.
- Do not import `github.com/Yakitrak/notesmd-cli/...`; exec the binary.
- One concern per package: `cli`, `vault`, `httpapi`, `config`.
- Files stay under 300 lines; split by responsibility before growing.

## Go (web server)

- Go 1.26+; standard library only for the server (`net/http`, `os/exec`,
  `encoding/json`, `embed`). A new dependency needs an ADR.
- `gofmt`, `go vet` and `staticcheck` are the linters; the gate is
  `make -C web qa`.
- Errors: wrap with `%w`, return typed/sentinel errors, map them to the JSON
  envelope in `httpapi`. No panics in request paths.
- Every exec call uses `exec.CommandContext` with a timeout, an argument array,
  capped output and no shell. User input never becomes a flag or a path without
  validation.
- Path handling: resolve the vault root with `EvalSymlinks`, then check
  `filepath.Rel(root, candidate)`; reject absolute paths, `..`, escapes and
  symlinks. `.md` only.
- HTTP: stdlib `ServeMux` method patterns, explicit status codes, bounded
  request bodies, security headers, Host/Origin/CSRF guards for writes.
- Logging: method, path, status, duration. Never log note content, query text
  or full filesystem paths from user input.
- Tests: table-driven where it helps; `httptest` for handlers; a fake CLI
  runner; no test touches the real `~/.config` or the repo fixture in place.

## TypeScript / React (web UI)

- TypeScript strict; no `any` in public props or API types.
- Function components and hooks; no class components. Server state belongs to
  TanStack Query, local UI state to `useState`/`useReducer`.
- API calls only through `src/api/`; components never call `fetch` directly.
- Query keys follow the contract; invalidate the narrowest key after a write.
- Tailwind 4 semantic tokens (OKLCH) only; no hardcoded hex, no shadows on
  content, no colored primary actions.
- Accessibility is part of done: labels, focus rings, keyboard dialog close,
  contrast in light and dark.
- Markdown rendering never enables raw HTML.
- Tests: Vitest + Testing Library, mocked network, meaningful assertions (no
  snapshots of whole pages).
- Files stay under 300 lines; extract components before they grow.

## Security

- Loopback bind, read-only default, writes behind `--allow-write`.
- Reverse proxy: only exact trusted origins (scheme + host + port), never a
  wildcard, suffix match or reflected `Origin`; preserve `Host`/`Origin`.
- No secrets in the repo, logs, tests or fixtures.
- New endpoints update `docs/specs/web-mvp.md`, `docs/security/security-profile.md`
  and the tests in the same change.

## Documentation

- Architecture changes update `docs/architecture/` and add an ADR under
  `docs/adrs/<YYYY-MM>/`.
- Route, selector or browser-flow changes update `docs/testing/`.
- Session learnings go to `docs/evolution/observations/` and the index.
