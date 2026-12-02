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
| `--trusted-origin` | `NOTESMD_WEB_TRUSTED_ORIGINS` (comma-separated) | empty | exact public origin accepted behind a reverse proxy; repeatable |

## Reverse proxy (nginx)

The Go server must stay on loopback. Put nginx (or another TLS terminator) in
front, restrict it to your LAN/Tailscale source ranges, and preserve the public
`Host`/`Origin` so the guards can verify them:

```nginx
server {
    listen 8092 ssl;
    listen [::]:8092 ssl;
    # include your TLS certificate/key or snippet here
    allow 192.168.1.0/24;   # LAN
    allow 100.64.0.0/10;    # Tailscale CGNAT
    deny all;

    client_max_body_size 1m;

    location / {
        proxy_pass http://127.0.0.1:8787;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }
}
```

Start the server with one `--trusted-origin` per public URL (scheme, host and
port must match the browser `Origin` exactly; no wildcards):

```bash
./bin/notesmd-web --allow-write \
  --trusted-origin https://notes.example:8092 \
  --trusted-origin https://notes.example.tailnet.example:8092
```

`Host` and `Origin` guards remain active; the trusted list only admits those
exact origins. There is **no authentication** in v1: the nginx ACL and the
loopback bind are the security boundary. The exposed instance is writable only
because the operator opted in with `--allow-write`; remove it to serve read-only.

## API

The contract is in [`../docs/specs/web-mvp.md`](../docs/specs/web-mvp.md).
Health check:

```bash
curl -s http://127.0.0.1:8787/api/health | jq
```

## UI

- Notes with a YAML frontmatter block (`---` … `---` at the start) show a
  **Properties** card above the markdown body: keys and values, with scalar
  arrays such as `tags` rendered as chips. The block itself is not rendered in
  the markdown.
- Malformed frontmatter shows a warning and keeps the original note visible; it
  never hides the body.
- Markdown is rendered without raw HTML (`react-markdown` + `remark-gfm`).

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
