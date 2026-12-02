# 2026-12-02 19:52 — web MVP implemented and verified

## What landed

- Go API under `web/` (`cmd/notesmd-web`, `internal/{config,cli,vault,httpapi}`)
  with the contract from `docs/specs/web-mvp.md`.
- React 19 + Vite 8 + Tailwind 4 UI under `web/ui` (TanStack Query, markdown
  preview, tree, search, create, daily, light/dark, mobile).
- Tests: Go unit + `httptest` + one real-CLI integration test; 8 Vitest tests.

## Verified

```bash
make -C web qa       # gofmt, vet, staticcheck, Go tests, biome, tsc, 8 Vitest
make -C web build    # web/ui/dist + web/bin/notesmd-web (UI embedded)
./web/bin/notesmd-web --help
```

Live API against a throwaway registry: health, vaults, tree, note, search,
create, daily; 403 read-only, 403 CSRF/Origin, 403 foreign Host, 400 traversal,
404 symlink. Search with `q=-foo` returns 200 (argv hardening).

Browser pass with Playwright 1.64 + system Chrome 158: tree → note → search →
create → daily → dark/light → 390 px mobile, no console errors. The Chrome
DevTools MCP was broken on this host (`DEFAULT_MAX_NODE_IDS` export error), so
the `use-my-browser` skill's Playwright profile was the fallback.

## Bug found by the browser pass

The backend returns `default: ""` when no default vault is set. The UI used
`vaults.data?.default ?? vaultList[0]?.name`, so `""` won over the first vault:
the select showed a vault but `TreePanel` received an empty string and rendered
"Select a vault". Fix: `||` fallback in `App.tsx` plus a Vitest regression test
with `default: ""`.

## Evidence

- `docs/testing/index.md` (recipe, selectors, last pass)
- `docs/testing/screenshots/2026-12-02/{light,dark,mobile}.png`
- `docs/architecture/index.md` §9 (implementation status)
- `docs/adrs/2026-12/2026-12-02-fork-overlay-web.md` (decisions + amendments)

## Notes for the next run

- The harness `dh-*` skills load at OpenCode startup; restart to use them from
  the project.
- `web/ui/dist` is ignored except `.gitkeep`; `make clean` restores it.
- Content cap for create/daily is 96 KiB because of Linux `MAX_ARG_STRLEN`.
- `mode=error` is a CLI no-op on existing notes (no 409).
- `cgr` 0.7.180 is installed but indexing is blocked by its SQLite executor
  (`VIEWs and/or subqueries nested too deep`), reproduced on the full repo and
  `web/` only in an isolated `CGR_HOME`. Use `rg`/`dh-explore`; retry after an
  upgrade. The shared `~/.cgr` state was left untouched.
