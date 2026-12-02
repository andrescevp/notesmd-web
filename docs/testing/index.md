# Testing — notesmd-web

## Layers

| Layer | Tool | Command | Scope |
|---|---|---|---|
| Go unit/handler | `go test` | `make -C web test-go` | path safety, CLI adapter, HTTP handlers |
| UI component | Vitest + Testing Library | `make -C web test-ui` | fetch mocking, states, create dialog |
| Quality gate | `web/scripts/qa.sh` | `make -C web qa` | gofmt, vet, staticcheck, tests, biome, tsc |
| Full gate | `web/scripts/qa.sh full` | `make -C web qa-full` | + build, govulncheck, osv-scanner |
| Browser | Chrome DevTools MCP | manual (below) | real rendering, console, light/dark |

## Fixture vault

`web/testdata/vault/` contains notes, a nested folder, frontmatter and a daily
note config. Never register it in the real Obsidian config. Use a throwaway
`XDG_CONFIG_HOME`:

```bash
TMP=$(mktemp -d)
mkdir -p "$TMP/obsidian"
cat > "$TMP/obsidian/obsidian.json" <<EOF
{"vaults":{"fixture":{"path":"/home/varisnull/workspace/notesmd-web/web/testdata/vault"}}}
EOF
XDG_CONFIG_HOME="$TMP" notesmd-cli list-vaults --json
XDG_CONFIG_HOME="$TMP" ./web/bin/notesmd-web --allow-write
```

The server reads the same registry through the CLI, so the temporary config is
all that is needed.

## Browser verification (Chrome DevTools MCP)

1. `make -C web build`
2. Start the server with the temporary registry (above) on
   `http://127.0.0.1:8787`.
3. `navigate_page` to the URL, `take_snapshot`, and check the console with
   `list_console_messages`.
4. Verify:
   - the vault selector lists `vault` (fixture basename);
   - `Projects` expands and `Alpha.md` renders headings, list and code block;
   - search for `needle` returns `Projects/Alpha.md`;
   - "New note" creates `Web test.md` and the tree refreshes;
   - "Daily note" creates `Daily/<today>.md`;
   - restarting without `--allow-write` disables both write actions and the API
     returns `403`;
   - the theme toggle switches light/dark and survives a reload.
5. Capture the selectors and any new flow in this file in the same change.

## Last pass — 2026-12-02

Tool: Playwright 1.64 with the system Chrome 158, using the
`my-local-llm-tools:use-my-browser` profile (`notesmd-web-check`). The Chrome
DevTools MCP was unavailable on this host (`DEFAULT_MAX_NODE_IDS` export error),
so the equivalent Playwright pass was used instead.

Passed: initial vault selection, lazy folder tree (`Projects`), note preview
(markdown + GFM table/code), search (`needle` → 2 hits), opening a search hit,
create note (`Browser smoke`), daily note, theme toggle to dark and back, and a
390×844 mobile viewport with the navigation sheet trigger visible. No console
errors or page errors.

Found and fixed during the pass: the API returns `default: ""` when no default
vault is configured; `App.tsx` used `??` and therefore treated the vault as
unselected (tree stuck on "Select a vault"). It now falls back with `||`, and
`browsing.test.tsx` has a regression test with an empty default.

Evidence:

| View | File |
|---|---|
| Light, initial | [`screenshots/2026-12-02/light.png`](screenshots/2026-12-02/light.png) |
| Dark, note + notice | [`screenshots/2026-12-02/dark.png`](screenshots/2026-12-02/dark.png) |
| Mobile, empty state | [`screenshots/2026-12-02/mobile.png`](screenshots/2026-12-02/mobile.png) |

## Selectors

The UI uses `data-testid` attributes for stable browser checks. Final list is
filled after the first UI implementation; keep it in sync with the components.

| Test id | Element |
|---|---|
| `vault-select` | vault selector |
| `tree` | note tree container |
| `tree-entry` | tree row (`data-path`, `data-entry-type`) |
| `note-view` | markdown preview |
| `search-input` | search box |
| `search-results` | result list |
| `create-note-button` | open create dialog |
| `create-note-dialog` | dialog root |
| `daily-note-button` | daily note action |
| `write-badge` | write-mode badge |
| `refresh-button` | header refresh |
| `theme-toggle` | light/dark toggle |

## Failure policy

A red gate is never waived to commit. If an upstream change breaks the overlay,
fix the overlay or pin the upstream merge; do not edit upstream code to make the
web build pass.
