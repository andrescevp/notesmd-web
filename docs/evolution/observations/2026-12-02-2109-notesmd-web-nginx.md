# 2026-12-02 21:09 — exposed notesmd-web through nginx on LAN/Tailscale

## What changed

- Added a repeatable `--trusted-origin` flag and
  `NOTESMD_WEB_TRUSTED_ORIGINS` env to the Go server. Host and Origin guards now
  accept loopback plus **exact** configured origins (scheme + host + port); no
  wildcards, suffix matches or reflected origins. Tests cover the config, the
  Host guard, the write Origin guard and invalid origin values.
- Deployed `notesmd-web.service` (systemd, user `varisnull`, loopback
  `127.0.0.1:8787`, `--allow-write`, exact trusted origins, `ProtectSystem=strict`
  + `ReadWritePaths=/home/varisnull/workspace`, memory/CPU caps).
- Deployed nginx TLS `:8092` with the local Jetson CA, ACL
  `192.168.1.0/24` + `100.64.0.0/10`, `proxy_set_header Host $http_host` and
  preserved `Origin`.
- ufw: `8092/tcp` from the LAN range and on `tailscale0` (v4 + v6).

## Verified

- `systemctl is-active notesmd-web` → active; `is-enabled` → enabled.
- Health over LAN, Tailscale and a hostname (`--resolve`) → `writeEnabled: true`,
  CLI v0.3.9.
- Trusted-origin POST to a missing vault → `404 not_found`; untrusted Origin →
  `403 blocked_request`; foreign Host → `403 blocked_host`.
- Headless Chrome through nginx: listed the registered vaults, rendered the
  tree, "Writes enabled" badge, no console errors. No real vault was written.
- `nginx -t` and reload clean; `ufw status` shows the rules.

## Decisions and gotchas

- **Writes enabled by explicit operator decision.** There is no auth; the
  nginx/ufw ACL is the boundary. Revert with `--allow-write` removed and a
  service restart.
- **Public repo vs private ops.** The notesmd-web repo is public, so its docs
  and tests use `notes.example` placeholders. The exact vhost, unit, addresses
  and ufw commands live in the private `jetson-nano-server` repo.
- **Host/Origin must be preserved.** A proxy that rewrites them blindly would
  weaken the guards. `$http_host` keeps the port so the trusted origin matches.
- The local CA must be installed on clients; the browser pass used
  `ignoreHTTPSErrors` in a throwaway context only.

## Evidence

- `docs/testing/index.md` (reverse-proxy recipe + last pass)
- `docs/adrs/2026-12/2026-12-02-nginx-lan-tailscale.md`
- Private ops: `system_config/docs/NOTESMD_WEB.md`,
  `system_config/docs/FIREWALL.md`, `system_config/docs/MAPPING.md`
