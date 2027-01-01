#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
base=1d886109b81516de7d650648eb9b22c2429aa7ac
test "$(git rev-parse "$base^{tree}")" = 3232f5793024daffee1b39825ba93a574e8bb997
git merge-base --is-ancestor "$base" HEAD
git diff --exit-code "$base" HEAD -- . ':!content/014' ':!core014' ':!packages/characters014' ':!tests/014' ':!player014' ':!tests/player014' ':!tests/014-b2'
echo "4ab27603bbe0d7254f97542a198f3dda28d02c859c4f39d6ff0bee2d47140ab1  package-lock.json" | sha256sum -c -
node sandbox012/build.mjs
node tests/014/codec.mjs
node tests/014/core.mjs
node tests/014/delta.mjs
node tests/014/physical.mjs
node tests/014/issuance.mjs
out=$(mktemp -d)
trap 'rm -rf -- "$out"' EXIT
node core014/build.mjs "$out/site"
node tests/014/browser.mjs "$out/site" "$out/probe"
python3 tests/014/variants.py "$out/variants"
node tests/014/variants.mjs "$out/variants" "$out/mutation"
node tests/014/debtor.mjs "$out/variants" "$out/grants"
node tests/014/faults.mjs "$out/site" "$out/faults"
node tests/014/stress.mjs "$out/site" "$out/stress"
