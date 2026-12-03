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

## Reverse proxy (nginx)

The deployed instance is reached through nginx on `:8092` (local Jetson CA),
which proxies to `127.0.0.1:8787` and allows only the LAN/Tailscale ranges.
Actual addresses live in the private ops repository; use placeholders here.

```bash
CA=/etc/ssl/jetson-ca/ca.crt
curl --cacert "$CA" https://notes.example:8092/api/health

# Trusted origin accepted: a missing vault must be 404, not 403.
curl --cacert "$CA" -X POST https://notes.example:8092/api/vaults/missing/notes \
  -H 'Content-Type: application/json' -H 'X-NotesMD-Web: 1' \
  -H 'Origin: https://notes.example:8092' \
  -d '{"name":"Probe","content":"x"}'

# Untrusted origin rejected.
curl --cacert "$CA" -X POST https://notes.example:8092/api/vaults/missing/notes \
  -H 'Content-Type: application/json' -H 'X-NotesMD-Web: 1' \
  -H 'Origin: https://evil.example' \
  -d '{"name":"Probe","content":"x"}'
```

For a browser pass through nginx, either install the local CA in the browser
profile or use a throwaway Playwright context with `ignoreHTTPSErrors: true`.
Verify the vault selector, tree, note preview, search and the write dialog; a
real write should only be performed against a non-production vault.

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

## Last nginx pass — 2026-12-02

Verified through nginx with the local CA (LAN and Tailscale addresses are in the
private ops repository; no private IPs are recorded here):

- `GET /api/health` returns `writeEnabled: true` and CLI v0.3.9 on both
  addresses; the host-local loopback endpoint still works.
- A trusted `Origin` POST to a missing vault returns `404 not_found` (the
  origin guard accepted it); an untrusted `Origin` returns `403 blocked_request`;
  a foreign `Host` returns `403 blocked_host`.
- Headless Chrome through nginx loaded the SPA, listed the registered vaults,
  rendered the tree and showed the "Writes enabled" badge with no console
  errors. No note was created against a real vault during the pass.
- ufw: `8092/tcp` from the LAN range and on `tailscale0` (v4 + v6).

## Frontmatter pass — 2026-12-02

Fixture `Inbox.md` (`title: Inbox`, `tags: [inbox, demo]`) through the loopback
build:

- The **Properties** card renders the two keys; `tags` shows as two chips.
- The `---` delimiters are not rendered in the markdown body.
- Light and dark screenshots captured; no console errors.
- Covered by 7 parser tests (`splitFrontmatter`) and the NoteView integration
  test (16 Vitest tests total).

| View | File |
|---|---|
| Frontmatter, light | [`screenshots/2026-12-02/frontmatter-light.png`](screenshots/2026-12-02/frontmatter-light.png) |
| Frontmatter, dark | [`screenshots/2026-12-02/frontmatter-dark.png`](screenshots/2026-12-02/frontmatter-dark.png) |

## Rich previews pass — 2026-12-03

Fixture: canonical vault + `web/testdata/assets/` copied to a throwaway vault on
loopback (`--allow-write`). One Playwright pass covered:

- rich note with frontmatter, Mermaid SVG, wiki links (`Inbox`, `Projects/Alpha`),
  a relative image and `![[sample.mp4]]` / `![[sample.mp3]]` media;
- search `needle` with `<mark>` snippets;
- HTML preview in `sandbox=""` iframe (the expected browser console message
  “Blocked script execution … sandboxed” confirms scripts are disabled);
- PDF iframe, DOCX (mammoth) text, XLSX (sheet table), CSV table, TXT preview,
  PNG image, MP4 `<video>` and MP3 `<audio>`;
- Edit → change → Save on `Inbox.md`, status “Saved”, and the API returns the
  edited content;
- graph open, search “Rich”, `#graph` tag search, folder filter, reset, neuron
  canvas and the accessible node list;
- no unexpected console/page errors.

Evidence:

| View | File |
|---|---|
| Rich note (Mermaid, wiki links, media) | [`screenshots/2026-12-03/rich-note.png`](screenshots/2026-12-03/rich-note.png) |
| Neuron graph | [`screenshots/2026-12-03/graph-neuron.png`](screenshots/2026-12-03/graph-neuron.png) |

## URL navigation — 2026-12-03

Every view is addressable and browser history is real:

| View | URL |
|---|---|
| Vault root | `/v/<vault>` |
| Folder | `/v/<vault>/browse/<path>` |
| Note | `/v/<vault>/note/<path>` |
| File | `/v/<vault>/file/<path>` |
| Search | `/v/<vault>/search?q=<query>&page=<n>` |
| Graph | `/v/<vault>/graph` |

Paths are vault-relative with each segment percent-encoded. The root/missing
vault performs one `replace` to the default vault; deep links keep their
note/file/search sub-route. Opening notes, files, folders, search pages and the
graph pushes history; the graph toggle restores the covered view with a
`replace`. Verify with Playwright: navigate note → file → folder → search →
graph, then `goBack`/`goForward` and assert the URL and rendered view.

## URL + 3D pass — 2026-12-03

Final Playwright pass with WebGL (SwiftShader) on a throwaway vault:

- `/` → `/v/vault` (single replace);
- note URL, file URL, folder browse URL, search URL, graph URL;
- Back and Forward restore the file/folder/search views;
- closing the graph uses `replace`, so Back does not reopen it;
- direct deep link `/v/vault/note/Inbox.md` reloads correctly;
- graph renders the 3D radiography canvas (`graph-mode` = “3D radiography”),
  with the 2D toggle/fallback available;
- no unexpected console/page errors.

Screenshot: [`screenshots/2026-12-03/graph-3d.png`](screenshots/2026-12-03/graph-3d.png).

## Code/table pass — 2026-12-03

Playwright on the throwaway vault + code fixtures:

- JSON, YAML, XML, TypeScript and CSS render highlighted tokens with the right
  language badge; HTML switches **Preview** (sandboxed frame) / **Source**
  (highlighted markup).
- CSV, TSV and XLSX all use the same sheet/table viewer.
- Width selector persists (`narrow` after reload) and **Full** switches the
  container to `max-w-none`.
- A 28-column `wide.csv` scrolls horizontally (`scrollWidth > clientWidth`) and
  the table keeps `w-max min-w-full` instead of compressing columns.
- Only the expected sandboxed-script console message was emitted.

| View | File |
|---|---|
| JSON highlighting, Full width | [`screenshots/2026-12-03/code-json.png`](screenshots/2026-12-03/code-json.png) |
| Wide table with horizontal overflow | [`screenshots/2026-12-03/code-wide-table.png`](screenshots/2026-12-03/code-wide-table.png) |

## Selectors

The UI uses `data-testid` attributes for stable browser checks. Final list is
filled after the first UI implementation; keep it in sync with the components.

| Test id | Element |
|---|---|
| `vault-select` | vault selector |
| `tree` | note tree container |
| `tree-entry` | tree row (`data-path`, `data-entry-type`) |
| `note-view` | note preview container |
| `markdown-view` | GFM/Mermaid/link/media renderer |
| `mermaid` | Mermaid diagram figure |
| `frontmatter` | YAML properties panel |
| `search-input` | search box |
| `search-results` | result list |
| `search-snippet` | highlighted result snippet |
| `search-file` | highlighted result file |
| `create-note-button` | open create dialog |
| `create-note-dialog` | dialog root |
| `daily-note-button` | daily note action |
| `write-badge` | write-mode badge |
| `refresh-button` | header refresh |
| `theme-toggle` | light/dark toggle |
| `note-editor` | Markdown editor |
| `file-view` | raw file preview container |
| `file-preview` | rendered file body |
| `file-width` | Narrow/Wide/Full selector |
| `file-download` | file download action |
| `code-preview` | syntax-highlighted code/data preview |
| `code-language` | highlighted language badge |
| `html-preview` | HTML Preview/Source tabs |
| `spreadsheet-preview` | CSV/TSV/XLSX sheet viewer |
| `data-table` | scrollable capped table |
| `text-preview` | plain-text preview |
| `graph-view` | neuron graph view |
| `graph-mode` | 3D/2D renderer badge |
| `graph-mode-toggle` | force 3D or 2D |
| `graph-3d-fallback` | 3D failure notice |
| `graph-filters` | graph filter toolbar |
| `graph-counts` | graph counts line |
| `graph-empty` | graph empty state |
| `graph-node-list` | accessible node list |
| `graph-truncated` | graph truncation notice |

## Failure policy

A red gate is never waived to commit. If an upstream change breaks the overlay,
fix the overlay or pin the upstream merge; do not edit upstream code to make the
web build pass.
