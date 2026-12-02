#!/usr/bin/env bash
# Start the web server against a throwaway copy of the fixture vault.
# Never touches the real Obsidian registry or the repo fixture.
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(mktemp -d "${TMPDIR:-/tmp}/notesmd-web-demo.XXXXXX")"
cleanup() { rm -rf "$ROOT"; }
trap cleanup EXIT INT TERM

mkdir -p "$ROOT/config/obsidian"
cp -R testdata/vault "$ROOT/vault"
printf '{"vaults":{"fixture":{"path":"%s"}}}\n' "$ROOT/vault" \
  > "$ROOT/config/obsidian/obsidian.json"

export XDG_CONFIG_HOME="$ROOT/config"
echo "fixture vault: $ROOT/vault"
echo "open: http://127.0.0.1:8787 (writes enabled)"
echo "press Ctrl+C to stop and remove the fixture"

if [ ! -x bin/notesmd-web ]; then
  go build -p 4 -o bin/notesmd-web ./cmd/notesmd-web
fi

bin/notesmd-web --allow-write "$@"
