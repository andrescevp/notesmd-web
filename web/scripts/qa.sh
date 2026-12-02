#!/usr/bin/env bash
# notesmd-web quality gate.
# Usage: ./scripts/qa.sh [fast|full]
set -euo pipefail

cd "$(dirname "$0")/.."
mode="${1:-fast}"
case "$mode" in fast|full) ;; *) echo "usage: $0 [fast|full]" >&2; exit 2 ;; esac

step() { printf '\n==> %s\n' "$*"; }
need() { command -v "$1" >/dev/null 2>&1 || { echo "missing required tool: $1" >&2; exit 1; }; }

need go
need gofmt
need staticcheck
need pnpm

if [ ! -d ui/node_modules ]; then
  step "install ui dependencies"
  (cd ui && pnpm install --frozen-lockfile)
fi

step "no upstream CLI imports"
if go list -deps ./... | grep -q '^github.com/Yakitrak/notesmd-cli'; then
  echo "web/ must not import the notesmd-cli Go packages" >&2
  exit 1
fi

step "gofmt"
unformatted="$(gofmt -l . | grep -v '^ui/' || true)"
if [ -n "$unformatted" ]; then
  echo "unformatted Go files:" >&2
  echo "$unformatted" >&2
  exit 1
fi

step "go vet"
go vet ./...

step "go test"
go test ./...

step "staticcheck"
staticcheck ./...

step "ui qa (biome + typecheck + vitest)"
(cd ui && pnpm run qa)

if [ "$mode" = "full" ]; then
  need govulncheck
  need osv-scanner
  step "ui build"
  (cd ui && pnpm run build)
  touch ui/dist/.gitkeep
  step "govulncheck"
  govulncheck ./...
  step "osv-scanner"
  osv-scanner scan source -r .
fi

step "gate ($mode) passed"
