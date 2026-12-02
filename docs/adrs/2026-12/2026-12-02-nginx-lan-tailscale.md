# ADR-0002 — Expose notesmd-web through nginx on LAN and Tailscale

- **Status:** Accepted
- **Date:** 2026-12-02
- **Deciders:** repository maintainer
- **Related:** [ADR-0001](2026-12-02-fork-overlay-web.md),
  [`docs/security/security-profile.md`](../../security/security-profile.md),
  [`docs/specs/web-mvp.md`](../../specs/web-mvp.md)

## Context

The web UI was built loopback-only (`127.0.0.1:8787`) with no authentication and
writes disabled by default. The operator wants to use it from other devices on
the home LAN and over Tailscale, including creating notes and the daily note.

The host already runs nginx as the single TLS terminator with the local Jetson
CA, per-service source-IP ACLs and matching ufw rules. Existing services
(Selkies, Beszel, Ollama) follow that pattern. The server must stay usable
without a login on a trusted private network, and the upstream CLI fork must
remain untouched.

## Decision

1. **nginx terminates TLS on port 8092.** It uses the existing local-CA
   certificate and allows only `192.168.1.0/24` (LAN) and `100.64.0.0/10`
   (Tailscale), plus loopback for host-local checks. Everything else is denied.
   ufw mirrors the same sources on the physical and Tailscale interfaces.
2. **The Go server stays on `127.0.0.1:8787`.** nginx proxies with
   `proxy_set_header Host $http_host` and preserves the browser `Origin`, so
   the DNS-rebinding and CSRF guards keep working. The server is started with
   one `--trusted-origin` per public URL; the list is exact (scheme + host +
   port), never a wildcard or a reflected origin.
3. **Writes are enabled on the exposed instance by explicit operator decision**
   (`--allow-write`). There is still no authentication: every peer inside the
   nginx/ufw ACL can read and write every registered vault.
4. **systemd owns the process.** `notesmd-web.service` runs as the vault owner
   with `HOME`/`XDG_CONFIG_HOME`, `ProtectSystem=strict`, a `ReadWritePaths`
   allowance for the workspace vaults, restart-on-failure and memory/CPU caps.
   `SIGINT`/`SIGTERM` still drain in 10 s.
5. **The public repository keeps placeholders.** Actual LAN/Tailscale addresses,
   certificate paths and the deployed unit/config are recorded in the private
   `jetson-nano-server` ops repository; `notesmd-web` documents the pattern and
   the trusted-origin mechanism only.

## Consequences

### Positive

- One TLS endpoint and one ACL pattern for every service on the host; clients
  install the Jetson CA once.
- The Go listener never leaves loopback, so the existing no-authentication
  design is not broadened beyond the private network.
- `Host`/`Origin` guards remain effective; the trusted-origin list is explicit
  and testable.
- systemd gives restart-on-failure, resource caps and journald logs.
- Upstream CLI code is still untouched; deployment is a configuration overlay.

### Negative / risks

- **No authentication.** LAN/Tailscale peers can read and write all registered
  vaults. This is accepted for a trusted private network; a public DNS name,
  port-forward or guest network requires an auth layer first.
- **Self-signed CA distribution.** Clients must install
  `/etc/ssl/jetson-ca/ca.crt`; automation must not disable verification.
- **Trusted-origin maintenance.** Changing the public hostname or port requires
  updating the systemd `--trusted-origin` list and restarting the service.
- **Proxy correctness.** A proxy that rewrites `Host`/`Origin` blindly would
  weaken the guards; the configuration is reviewed as security code.
- **Writes through argv.** The 96 KiB content cap remains; nginx body limits
  must stay above the JSON envelope but below abuse levels.
- **Single point of failure.** nginx is the only external path; the service is
  unreachable if nginx or the TLS certificate fails.

### Security and documentation

- `docs/security/security-profile.md` gains the nginx trust boundary, SR-9 and
  the residual risks above.
- `docs/testing/index.md` records the reverse-proxy checks (TLS, ACL, trusted
  Origin, write round-trip) and the browser pass URL pattern.
- `docs/architecture/index.md` shows the client → nginx → loopback topology.
- The private ops repo records the exact unit, vhost, ufw rules and addresses.

## Alternatives considered

| Alternative | Why rejected |
|---|---|
| Bind the Go server to `0.0.0.0:8787` and expose it directly | No TLS, no per-source ACL, bypasses the established nginx pattern; increases the attack surface. |
| Add HTTP Basic Auth / OAuth in v1 | No credential store or user model; the operator accepted the private-network boundary. Revisit if the exposure grows. |
| Tailscale Serve/Funnel as the only ingress | Funnel is public; Serve would duplicate TLS/ACL management and diverge from the other services. nginx remains the single pattern. |
| Mount the app under the OpenCode vhost/subpath | OpenCode has its own auth include and origin rules; coupling the apps is brittle. |
| Keep read-only on the exposed instance | The operator explicitly chose writes for real use; the risk is documented and accepted. |
