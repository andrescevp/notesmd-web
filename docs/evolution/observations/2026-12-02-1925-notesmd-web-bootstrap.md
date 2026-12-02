# 2026-12-02 19:25 — notesmd-web bootstrap

## Goal

Create `andrescevp/notesmd-web`, a fork of `Yakitrak/notesmd-cli`, with a new
`web/` overlay (Go API + React/Vite/Tailwind UI) and the dev harness installed
project-scoped. Upstream CLI code must stay pristine.

## Decisions

- Fork overlay: all product code under `web/`; root CLI files are read-only.
- Integration through the `notesmd-cli` binary (`os/exec`), never by importing
  its Go packages, so upstream refactors cannot break the web build.
- Reads of tree/note content go directly to the vault filesystem with
  `EvalSymlinks` + `filepath.Rel` confinement; search and writes delegate to
  the CLI.
- Writes are opt-in (`--allow-write`), loopback-only, with CSRF and
  DNS-rebinding guards.
- Harness pinned to `dev-harness-skills` v0.14.1, project scope, MCP `dh`
  command pinned to the same tag.
- Go 1.27.4 installed user-locally (`~/.local/go`, sha256 verified); recorded in
  the `jetson-nano-server` repo.

## Verified CLI contract (v0.3.9)

Using a throwaway `XDG_CONFIG_HOME` with
`config/obsidian/obsidian.json`:

```bash
notesmd-cli list-vaults --json
# [{"name":"vault","path":"/tmp/.../vault"}]

notesmd-cli search-content needle --vault vault \
  --no-interactive --format json --page 1 --page-size 25
# {"page":1,"page_size":25,"total_results":2,"has_more":false,"results":[...]}

notesmd-cli create "Web test" --vault vault --content "# Web test"
# -> <vault>/Web test.md

EDITOR=/bin/true notesmd-cli daily --vault vault --editor --content "..." 
# -> <vault>/Daily/2026-12-02.md (no desktop app opened)
```

## Gotchas

- `notesmd-cli` reads Obsidian's `obsidian.json`, not a project-local file.
  Tests/demos must override `XDG_CONFIG_HOME`; never register the fixture in the
  real config.
- `daily` always opens Obsidian/editor at the end. The web adapter uses
  `--editor` with `EDITOR=/bin/true` to keep the CLI's folder/format/template
  logic without a desktop side effect.
- `create` applies the vault's default folder and creates intermediate
  directories; the web layer returns `{ok:true}` and refetches the tree instead
  of guessing the resulting path.
- Search pagination is 1-based; the CLI caps `page-size` at 100.
- Vault names are the basename of the registered path; duplicate basenames are
  rejected by the CLI.
- The harness plugin loads at OpenCode startup; installing it mid-session
  requires a restart before `dh-*` skills appear in the picker. The setup steps
  were executed from the installed `SKILL.md`.

## Next

- Finish the Go/UI implementation and the browser pass.
- Index the repo with `cgr start --repo-path . --update-graph` (exclude vendor,
  node_modules, dist).
- Record selectors and the browser recipe in `docs/testing/`.
