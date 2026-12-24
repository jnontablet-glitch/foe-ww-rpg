#!/usr/bin/env bash
# Run the original 04 tests against the six primary assets from the extracted player.
set -euo pipefail
cd "$(dirname "$0")/.."
site=$(realpath "$1")
out=$(realpath -m "$2")
mkdir -p "$out"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
ln -s "$site" "$stage/player012"
mkdir "$stage/sandbox012"
ln -s "$site" "$stage/sandbox012/dist"
ln -s "$PWD/sandbox012/frozen" "$stage/sandbox012/frozen"
testfile=$PWD/tests/012-ui/player.mjs
(cd "$stage"; node "$testfile" "$out/screens") | tee "$out/player.log"
(cd "$stage"; VISITS=1 node "$testfile" "$out/visits") | tee "$out/visits.log"
