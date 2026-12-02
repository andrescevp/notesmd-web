# Standards selection — notesmd-web

Date: 2026-12-02. Scope: local web UI + JSON API + CLI exec boundary.

## Selected standards

| Standard | Version | Application |
|---|---|---|
| OWASP ASVS | 5.0 | Level 1 subset for a local single-user app |
| OWASP Top 10 | 2021 | A01, A03, A05, A06, A08, A09 |
| OWASP API Security Top 10 | 2023 | API1, API2, API4, API8, API10 |
| CWE | current | CWE-22 (path traversal), CWE-78 (OS command injection), CWE-79 (XSS), CWE-352 (CSRF), CWE-400 (resource exhaustion) |
| CVSS | 4.0 | Finding severity when an audit runs |

## ASVS 5.0 Level 1 mapping (subset)

| Chapter | Requirement | How it is met |
|---|---|---|
| V1 Encoding | Output encoding for markdown/text | React escaping; no raw HTML in `react-markdown` |
| V2 Validation | Server-side input validation | Path cleaning/confinement, name/content length caps, enum for write mode |
| V3 Web frontend | Security headers, no sensitive data in URLs | Host/Origin guards, nosniff/frame-deny/referrer headers; note paths are not secrets but stay in query strings only |
| V5 File handling | Path traversal and upload limits | `EvalSymlinks` + `filepath.Rel`; `.md` only; 2 MiB read cap |
| V7 Error/logging | No secrets in logs, safe errors | Error envelope without stack traces; no note content logged |
| V8 Data protection | Least data in transit/at rest | TLS via nginx for LAN/Tailscale; backend loopback; no persistence beyond the vault |
| V13 API | Method/status correctness, rate/size limits | Method patterns, bounded body and CLI output, timeouts |
| V14 Config | Secure defaults | Read-only default, loopback bind, writes opt-in |

## API Top 10 mapping

| Risk | Control |
|---|---|
| API1 Broken object level authorization | Single-user loopback model; vault resolved by exact registry name |
| API2 Broken authentication | No auth by design; nginx ACL + ufw, loopback backend, exact trusted origins; documented residual risk |
| API4 Unrestricted resource consumption | 96 KiB write content, 2 MiB notes, 1 MiB CLI output, 500-entry tree, 100-result search, 10 s CLI timeout |
| API8 Security misconfiguration | Secure defaults, pinned harness, explicit headers |
| API10 Unsafe consumption of APIs | CLI JSON parsed defensively; unknown shapes return `500 cli_error`, never panics |

## Out of scope

- Public-internet deployment, OAuth/OIDC, WAF. TLS termination is delegated to
  nginx for the private deployment.
- Mobile/desktop clients.
- Compliance certifications.

## Review triggers

Re-run `dh-threat-model` and this selection when the app gains authentication, a
public DNS name/port-forward or a new ingress, note editing/deletion, plugin
execution, or any new outbound network call.
