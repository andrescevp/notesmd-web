# Worktree Lifecycle

Owner: `dh-create-worktree`. This file is the project-owned contract; do not
overwrite it without review.

## Layout

- Main checkout: `/home/varisnull/workspace/notesmd-web`
- Worktrees: `/home/varisnull/workspace/notesmd-web-worktrees/<slug>`
- Branch: `feat/<slug>` from `main`; one plan per worktree.

## Before create

1. `git -C ~/workspace/notesmd-web fetch --all --prune`
2. The main checkout must be clean (`git status --porcelain` empty).
3. Confirm the slug is lowercase, hyphenated and unique.

## Create

```bash
git -C ~/workspace/notesmd-web worktree add \
  ~/workspace/notesmd-web-worktrees/<slug> -b feat/<slug> main
cd ~/workspace/notesmd-web-worktrees/<slug>
```

Bootstrap the nested modules (they are not tracked caches):

```bash
cd web && go mod download
cd ui && pnpm install --frozen-lockfile
```

Keep `docs/plans` at the **main checkout** root; a worktree reads the plan from
there or carries the plan branch consistently. Never create a package-local
`docs/plans`.

## After create

- Use a unique port: `./web/bin/notesmd-web --addr 127.0.0.1:8788` for the
  second worktree, and so on.
- Run `make -C web qa` before the first commit.
- Do not copy vault data into the worktree; register fixture vaults through the
  CLI registry or a temporary `XDG_CONFIG_HOME`.

## Merge

From the main checkout:

```bash
git switch main
git merge --no-ff feat/<slug>
make -C web qa-full
git push origin main
```

If the branch changed the HTTP contract, update `docs/specs/web-mvp.md` and the
UI client in the same merge. If it changed selectors/routes, update
`docs/testing/`.

## Remove

```bash
git -C ~/workspace/notesmd-web worktree remove \
  ~/workspace/notesmd-web-worktrees/<slug>
git -C ~/workspace/notesmd-web branch -d feat/<slug>
```

Remove only after the merge is pushed and the gate is green. A dirty worktree is
never force-removed without explicit confirmation.
