#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p "${1:-dist/results}"
export EVIDENCE="$(realpath "${1:-dist/results}")"
node build.mjs > "$EVIDENCE/pins.log"
for mode in native compiled; do
  node test/check.mjs "$mode" | tee "$EVIDENCE/$mode.log"
done
for trace in groups S04 P13 tour-true tour-false reverse-true reverse-false capacity; do
  cmp "$EVIDENCE/native-$trace.json" "$EVIDENCE/compiled-$trace.json"
done
node test/browser.mjs | tee "$EVIDENCE/browser.log"
node test/isolation.mjs | tee "$EVIDENCE/isolation.log"
node test/limit.mjs | tee "$EVIDENCE/limits.log"
