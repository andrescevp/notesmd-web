# notesmd-web

Local web interface for Obsidian vaults, built on top of the
[`notesmd-cli`](https://github.com/Yakitrak/notesmd-cli) fork. The upstream CLI
is untouched: the web server invokes the `notesmd-cli` binary and reads vault
files through a path-confined service.

## Requirements

- Go 1.26.1+
- Node 24 + pnpm 12
- `notesmd-cli` on `PATH` (v0.3.9 tested) with at least one registered vault

## Quick start

```bash
make build                 # builds web/ui/dist and web/bin/notesmd-web
./bin/notesmd-web          # read-only on http://127.0.0.1:8787
./scripts/demo.sh          # fixture vault + writes, throwaway registry
```

Enable note creation (writes are disabled by default):

```bash
./bin/notesmd-web --allow-write
```

Development (two terminals):

```bash
make api                   # Go API on 127.0.0.1:8787
make ui-dev                # Vite on 5173, proxies /api
```

## Flags

| Flag | Env | Default | Meaning |
|---|---|---|---|
| `--addr` | `NOTESMD_WEB_ADDR` | `127.0.0.1:8787` | listen address |
| `--cli` | `NOTESMD_CLI_BIN` | `notesmd-cli` | CLI binary |
| `--allow-write` | `NOTESMD_WEB_ALLOW_WRITE=1` | `false` | enable create/daily |

## API

The contract is in [`../docs/specs/web-mvp.md`](../docs/specs/web-mvp.md).
Health check:

```bash
curl -s http://127.0.0.1:8787/api/health | jq
```

## Tests and quality gate

```bash
make test      # Go + Vitest
make qa        # gofmt, go vet, staticcheck, tests, biome, tsc
make qa-full   # qa + build + govulncheck + osv-scanner
```

## Layout

- `cmd/notesmd-web/` — entrypoint and wiring.
- `internal/cli/` — exec adapter over `notesmd-cli` (fake runner in tests).
- `internal/vault/` — registry guard, path confinement, tree and note reads.
- `internal/httpapi/` — routes, middleware, embedded SPA.
- `ui/` — React 19 + Vite + Tailwind 4 + TanStack Query.

See [`../AGENTS.md`](../AGENTS.md) for the upstream merge policy and the dev
harness loop.
