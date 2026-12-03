# Final review resolution — rich-preview-graph

Date: 2026-12-03. Review: [`review.md`](review.md) (request changes).

| Finding | Resolution |
|---|---|
| **P1** Plan `## Execution Record` unfilled / status Pending | Record filled with workspace, branch, `ba3708a..062835e`, summary, ADRs and references; plan status Completed, `active: false`; `docs/plans/index.md` created. |
| **P2** Spec §2.2 understated the sandbox CSP | `web-rich-preview.md` now names `text/html`, `application/xhtml+xml`, `image/svg+xml` and other `+xml`/XML types. |
| **P3** Zero-match search hid the whole field | `GraphView` now keeps the canvas visible and only shows `graph-empty` when folder/tag/orphan filters yield zero nodes; counts show `0 matches`. Test updated. |
| **P3** Graph default HTML tooltip | `nodeLabel={() => ""}` disables the force-graph tooltip HTML sink; canvas labels/hover remain; test added. |
| **P3** `/resolve` walks for every target | Exact-path short-circuit is implemented/tested; basename fallback remains bounded by the documented resolver behavior and is listed as a follow-up open question. |
| **P3** `FileView` static vs ADR D5 | ADR D5 amended to state the FileView shell is thin/static and the expensive converters are lazy chunks. |
| **P3** Docs drift (README bullet, selectors, xlsx name, spec status) | README line fixed; graph selectors documented; spec names `read-excel-file`; spec status set to implemented/verified. |
| **P3** Test/evidence gaps | 167 Vitest tests, 130 Go tests, `qa-full` clean; browser pass includes console expectation and light/dark/fixture screenshots. Remaining deferrals are documented in the plan Open Questions. |

Validation after fixes: `make -C web qa-full` green (no vulnerabilities), UI 167 tests,
Go 130 tests, Playwright rich-preview pass.
