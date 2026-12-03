# Code Review Summary

**Scope**: Phase 1 backend — tree `file` entries, raw file streaming, `PUT /note`, graph scan, wiki target resolve, and their tests.
**Packages**: `web/` (`internal/vault`, `internal/httpapi`). `web/ui/**`, `docs/**` and upstream CLI files were **not reviewed** (concurrent work / out of scope) and are not reported as clean.
**Spec**: `docs/specs/web-rich-preview.md` §2, `docs/plans/rich-preview-graph/plan.md` Phase 1.
**Overall risk**: Medium
**Verdict**: Request changes

Backend gate (run from `web/`): `gofmt -l .` clean, `go vet ./...` clean, `go test -count=1 ./...` green, `staticcheck ./...` clean.

## Findings

### [P0] Blocking

None.

### [P1] High

- **`.xhtml` / `.xht` bypass the HTML sandbox and execute script in the app origin**
  - **Package**: `web` (`internal/httpapi`)
  - **Location**: `web/internal/httpapi/file.go:36-39`
  - **Why it matters**: §2.2/CSP intent is that HTML may not run scripts ("HTML files are previewed in a sandboxed iframe (no scripts)", plan risk "XSS via HTML/SVG"). The switch covers only `text/html` and `image/svg+xml`, but the endpoint serves any vault file and removes `X-Frame-Options` on every successful response. `mime.TypeByExtension(".xhtml"/".xht")` is `application/xhtml+xml`, so the response has **no sandbox CSP and no XFO**. Direct navigation to `/api/vaults/{vault}/file?path=evil.xhtml` renders as a same-origin XHTML document and its inline/remote script runs. From there the script can read every note through `/api/vaults/{vault}/note` and, when `--allow-write` is on, save notes with `PUT` (same-origin, so the `X-NotesMD-Web`/Origin guards are satisfied). The UI sandbox attribute does not help when the raw URL is opened directly (a note can link to it; any "open/download" affordance exposes it).
  - **Evidence**: probe against the real handler with `/etc/mime.types` loaded:
    `page.html ct="text/html" csp="sandbox" xfo=""`, `page.xhtml ct="application/xhtml+xml" csp="" xfo=""`, `page.xht` identical.
  - **Fix**: extend the branch to every type a browser may render as a document, e.g.
    `case "text/html", "application/xhtml+xml", "image/svg+xml": w.Header().Set("Content-Security-Policy", "sandbox")`,
    or invert it to a default-sandbox policy with a small allowlist (`image/*` except SVG, `audio/*`, `video/*`, `application/pdf`, `text/plain`, `application/octet-stream`). Add `page.xhtml` to `TestFileSandboxCSP`. Consider updating §2.2 to name XHTML explicitly.

### [P2] Medium

- **`OpenFile` opens before checking "regular file", so a FIFO in a vault blocks the handler forever**
  - **Package**: `web` (`internal/vault`)
  - **Location**: `web/internal/vault/file.go:48-63`
  - **Why it matters**: `os.Open` on a FIFO with no writer blocks in `open(2)`; request-context cancellation and the server's `WriteTimeout` do not interrupt it, so the goroutine is never released. Any FIFO in a vault (sync/backup tool artefact or a deliberately crafted vault) makes every `GET /file?path=<fifo>` leak a goroutine, which is an unbounded DoS on a long-running service. `ReadNote`/`WriteNote` already `Stat` first; only `OpenFile` does not.
  - **Evidence**: probe with `syscall.Mkfifo(root+"/pipe.bin", 0600)` — `OpenFile` had not returned after 500 ms.
  - **Fix**: `os.Stat(real)` (or `Lstat`) before `os.Open`, return `ErrNotFound` when `!info.Mode().IsRegular()`, then keep the existing post-open `file.Stat()` re-check. Add a test using `syscall.Mkfifo` that asserts a timely error (this also covers special files generally).

- **The 5000-link graph cap and `truncated`-for-links semantics are untested**
  - **Package**: `web` (`internal/vault`)
  - **Location**: `web/internal/vault/graph_test.go:165-169` (and cap logic at `web/internal/vault/graph.go:125-129`)
  - **Why it matters**: `TestGraphCaps` only re-asserts the constants against literals; `TestGraphTruncatesNodes` covers nodes only. §2.4 and §5 ("graph links/caps") require the link cap to be verified. A regression in the `linksFull`/`break` path (dropping the last link, over/under-count, `truncated` not set, later notes still parsed) would pass the suite. The implementation is currently correct — a probe with 4 index notes × 1500 targets returned `links=5000 truncated=true` — but nothing in the repo locks it in.
  - **Fix**: add a test with ~1500 target notes and 4 index notes each linking all of them; assert `len(Links) == MaxGraphLinks && Truncated`. Add the boundary case (exactly 5000 edges ⇒ `Truncated == false`) and a node-boundary case at exactly `MaxGraphNodes` (the check is `len(files) >= limit`, so off-by-one regressions are silent). Replace `TestGraphCaps` with behavioural assertions instead of constant equality.

- **`/resolve` walks the entire vault on every call; the UI calls it per wiki link**
  - **Package**: `web` (`internal/vault`)
  - **Location**: `web/internal/vault/resolve.go:28-36`
  - **Why it matters**: `ResolveTarget` calls `walkNotes` over the whole vault to build the path list, with no cap or memoisation. Per §3.1 the SPA resolves each `[[Target]]` through this endpoint, so rendering one note with *L* wiki links costs *L* full-vault walks (a 2000-note vault with 50 links ≈ 100k directory-entry stats per note view). This is a visible latency cliff on the Orin Nano, and unlike the graph there is no cap or `truncated` signal.
  - **Fix**: before walking, try the exact path directly (`v.locate(name)`/`<name>` + `.md`) and return it if regular; only walk for the basename fallback. Bound the fallback at `MaxGraphNodes` (404 when exceeded) or add a small in-memory basename index with a short TTL (the plan forbids persistent state, not caching). The graph endpoint has the same re-scan cost (`graph.go:69-135`) but is called once per graph view, so caching there is optional.

### [P3] Low

- **Notes with long names cannot be saved (temp name embeds the full basename)**
  - **Package**: `web` (`internal/vault`)
  - **Location**: `web/internal/vault/note.go:157`
  - **Why it matters**: `os.CreateTemp(dir, tempFilePrefix+filepath.Base(target)+"-*")` prefixes 17 bytes plus the whole basename; a valid 233-byte name already exceeds `NAME_MAX` (255) and the PUT returns 500 `internal_error` with "file name too long".
  - **Evidence**: probe — name length 233 and 253 failed; 203 succeeded.
  - **Fix**: `os.CreateTemp(dir, tempFilePrefix+"*")` (the prefix already keeps it hidden and out of listings) and add a test with a ~240-byte note name.

- **Package doc still says the vault package "never writes"**
  - **Package**: `web` (`internal/vault`)
  - **Location**: `web/internal/vault/vault.go:1-3`, `:42-43`
  - **Why it matters**: `WriteNote` now performs confined writes, so the package/`Service` contract comments are wrong and will mislead the next change (e.g. a reviewer assuming reads-only invariants).
  - **Fix**: update both comments to state "reads and confined atomic note updates; never creates files".

- **`Tree` lists entries inside dot directories that `/file` and `PUT` refuse**
  - **Package**: `web` (`internal/vault`, `internal/httpapi`)
  - **Location**: `web/internal/vault/tree.go:78-103`, `web/internal/vault/file.go:37-39`, `web/internal/vault/note.go:107-109`
  - **Why it matters**: `GET /tree?path=.obsidian` now returns `file` entries such as `.obsidian/app.json` (child names are dot-checked, the requested path is not), but `GET /file?path=.obsidian/app.json` and `PUT` always 404. The listing advertises unopenable entries. Not reachable through the SPA's own folder list, hence low.
  - **Fix**: reject a `Tree` path containing any dot segment (consistent with `OpenFile`), or deliberately allow dot-dir contents everywhere and document it. Add a test either way.

- **One unreadable entry aborts the whole graph/resolve scan**
  - **Package**: `web` (`internal/vault`)
  - **Location**: `web/internal/vault/graph.go:162-195`
  - **Why it matters**: `walkNotes` returns the first walk error (e.g. a `000`/`700 root` directory inside a shared vault), so `/graph` returns 500 and every `/resolve` call fails, even though only one subtree is unreadable. §2.4 allows 500 on a scan error, but partial degradation is better for a viewer and the failure mode is a whole-vault outage from one bad directory.
  - **Fix**: in `walkNotes`, skip entries where `errors.Is(walkErr, fs.ErrPermission)` (and `readGraphFile` failures), remembering that the result is incomplete; surface that via `Truncated` or a bounded log line. Add a test with a `chmod 000` subdirectory (skip as root).

- **Frontmatter parsing splits the full 2 MiB note for every graph node**
  - **Package**: `web` (`internal/vault`)
  - **Location**: `web/internal/vault/frontmatter.go:9-27`
  - **Why it matters**: `strings.Split(content, "\n")` allocates a line slice for the whole bounded read even though frontmatter is at the top; over 2000 notes this is the dominant allocation/GC cost of a graph request on a unified-memory board.
  - **Fix**: only inspect the leading bytes (e.g. first 64 KiB) or scan lines with an early exit once the closing `---` is found; return as soon as the block ends.

- **Links are extracted from fenced code and inline code, producing false graph edges**
  - **Package**: `web` (`internal/vault`)
  - **Location**: `web/internal/vault/links.go:25-38`
  - **Why it matters**: a documentation note containing `[[Example]]` or `[x](y.md)` inside a code fence creates edges Obsidian does not have. The plan asks the graph not to misrepresent the vault; "best effort" covers unresolved targets, not links that do not exist in rendered content.
  - **Fix**: strip fenced blocks (and ideally inline code spans) before running the regexes, or accept and document the limitation in `docs/specs` and the UI's empty/help text. A test with a fenced example would pin the chosen behaviour.

- **Test-strength gaps for controls that are currently correct**
  - **Package**: `web` (`internal/httpapi`, `internal/vault`)
  - **Locations / what to add**:
    - `web/internal/httpapi/file_test.go:74-79` asserts `X-Frame-Options: DENY` only on `/api/health`; also assert it on a **failed** file request (probe shows 404 keeps `DENY`, but nothing locks it).
    - `web/internal/httpapi/file.go:45-56` — `inlineDisposition` is a header-injection control (quotes, backslashes, control chars) with no unit test. Add a filename containing `"`, `\`, `\r`, `\n` and assert the sanitized value.
    - `web/internal/httpapi/update_test.go:213-226` — the only write-failure test fails at `CreateTemp` (directory `0500`), so the `discard()`/`os.Remove` cleanup paths in `writeFileAtomic` are never exercised. Assert the note directory contains no `.notesmd-web-tmp-*` file after a forced failure, and assert the original note is unchanged.
    - Graph symlink skipping (`web/internal/vault/graph.go:180-185`) is security-relevant and untested; a probe confirms symlinked notes and dirs are skipped, but only the tree/file paths have tests. Add a symlinked note + symlinked directory case.
    - `TestUpdateNote` does not assert that the CLI runner was never invoked; add `len(runner.createCalls) == 0` to make "no CLI normalisation" explicit alongside the byte-for-byte assertion.
    - `TestResolveTargetErrors` accepts either `ErrNotFound` or `ErrInvalidPath` for `../Inbox`; pin one (the HTTP test expects 404), otherwise an escape regression that changes the sentinel stays green.

## Verified as correct (no finding)

- **Path confinement** for tree/file/note/graph/resolve: `cleanRelative` rejects control bytes, backslashes, absolute/drive-letter paths and `..`; `locate` `Lstat`s the final component, refuses symlinks, `EvalSymlinks` the rest and re-checks containment with `filepath.Rel`. Probes: `../Inbox`, `a/../../Inbox`, `..`, `.` all rejected; symlinked files/dirs skipped by tree, file, note and graph.
- **File streaming**: `http.ServeContent` serves Range/HEAD without buffering (`Content-Range`, 206, 416, HEAD `Content-Length` tested); headers `Content-Type` (with octet-stream fallback), `Content-Disposition: inline`, `Cache-Control: private, max-age=60`, `nosniff` present; `X-Frame-Options` removed only after a successful `OpenFile` and still `DENY` on the 404 path (probed); HTML/SVG get `CSP: sandbox`.
- **PUT**: `writeGuard` (write flag, JSON content type, `X-NotesMD-Web`, Origin) enforced before decoding; only an existing regular `.md` is replaced; symlink/dot/dir/non-md/missing all 404 and leave files untouched; `2 MiB` content and `4 MiB` body caps both 413; write is temp+`Sync`+`Chmod`+`Rename` with cleanup on every error path; original permission bits preserved (0640 tested); content written byte-for-byte including `\n`, `\t`, `\\`, Windows paths and frontmatter (two tests); no CLI call.
- **Graph**: 2000/5000 caps and `truncated` verified by probe (exactly 2000 nodes ⇒ not truncated, 2001 ⇒ truncated; 5000 edges ⇒ truncated); 2 MiB per-file read cap; context checked per entry and per file; dedupe by `(source,target)`; self-links, unresolved/external/anchor/non-`.md` targets dropped; wiki alias/heading and markdown angle-bracket/percent-encoded targets resolve; exact path before case-insensitive shortest-basename; tags/title best effort (inline, block, quoted, `#` prefix); empty slices encode as `[]`, not `null`.
- **Resolve**: exact path, `.md` suffix, `#heading` stripping, case-insensitive basename, shortest-path tie-break; empty/whitespace ⇒ 400, missing ⇒ 404, parent segments ⇒ 404.
- **Hygiene**: error envelope/status mapping matches §2.2–2.5 (`ErrInvalidPath` 400, `ErrNotFound`/`ErrVaultNotFound` 404, `ErrTooLarge` 413, other 500); no `panic`/`unwrap`/`os.Exit` in production code; no CLI package import added; every changed/new Go file is under 300 lines (largest new: `update_test.go` 226; largest changed: `handlers.go` 239); `gofmt`/`vet`/`staticcheck`/tests clean.

## Suggested Next Steps

- [ ] Fix the P1 XHTML/XHT sandbox gap and add its test case.
- [ ] Fix the FIFO open-before-stat hang; add the special-file test.
- [ ] Add the graph link-cap/boundary tests and the missing control tests listed under P3.
- [ ] Decide on `/resolve` cost (exact-path short-circuit and/or bounded walk) before the UI fans it out per wiki link.
- [ ] Re-run `gofmt -l . && go vet ./... && go test -count=1 ./... && staticcheck ./...` after fixes.
