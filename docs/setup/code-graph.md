# Code graph — notesmd-web

Status: **BLOCKED** (2026-12-02) by an upstream `code-graph-rag` SQLite executor
error. Treat the graph as unavailable until the tool is upgraded or patched.

## Versions

- `code-graph-rag` 0.7.180 (`cgr`), embedded **SQLite** backend.
- Go 1.27.4 and TypeScript/TSX grammars are detected.
- No Docker/Memgraph/Qdrant is used.

## Attempts

| Attempt | Scope | Result |
|---|---|---|
| 1 | Shared `~/.cgr`, full repo | `OperationalError: VIEWs and/or subqueries nested too deep` |
| 2 | Shared `~/.cgr`, delete the partial project | same error (pre-existing shared graph) |
| 3 | Isolated `~/.cgr-notesmd-web`, full repo | same error |
| 4 | Isolated `~/.cgr-notesmd-web`, `web/` only, batch 100 | same error |

The failure is in `codebase_rag/embedded_graph/executor.py:512`
(`_materialize` → `sq.create_temp_as`). It is the SQLite executor hitting its
view/subquery depth limit, not a parse error in the repository. It reproduces
on a clean isolated state with only the web overlay.

## Impact

`dh-code-query` cannot answer structural questions until `cgr` is fixed.
`dh-explore` and `rg` remain the fallback. The project gates, tests, build and
browser pass do not depend on the code graph.

## Safe retry

1. Upgrade the tool (`uv tool upgrade code-graph-rag`) and check the release
   notes for the SQLite executor.
2. Use a **fresh isolated** state so the shared graph is untouched:
   ```bash
   export CGR_HOME=/home/varisnull/.cgr-notesmd-web
   GRAPH_BACKEND=sqlite cgr start --repo-path ~/workspace/notesmd-web \
     --update-graph --batch-size 100 \
     --exclude vendor --exclude web/ui/node_modules --exclude web/ui/dist \
     --exclude web/bin --exclude docs --exclude mocks
   ```
3. Verify with `cgr stats --repo-path ~/workspace/notesmd-web`.
4. **Never** delete or reset `~/.cgr` (it holds other projects' indexes) without
   explicit approval. Delete only a project you own:
   `cgr delete-project --repo-path <path>`.

## Intended scope and exclusions

- Index the workspace root once if the tool works; otherwise `web/` per package
  is the fallback scope for structural questions about the overlay.
- Exclude `vendor/`, `web/ui/node_modules/`, `web/ui/dist/`, `web/bin/`,
  `docs/.vitepress/`, `.git/`.
- `cgr` state lives under `CGR_HOME` (default `~/.cgr`), outside the repo.
- Re-index after structural edits or keep `cgr watch` running.

## Global warnings (not caused by this project)

`cgr doctor` also reports interrupted syncs from other projects on this host and
optional Ollama models not pulled. Do not pull multi-GB models or delete other
projects' graphs without explicit approval.
