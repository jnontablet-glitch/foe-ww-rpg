#!/usr/bin/env bash
set -euo pipefail
out=$(realpath "$1")
cd "$(dirname "$0")/.."
site="$out/extracted"
(cd "$site"; sha256sum --quiet -c "$out/ASSETS.sha256")
ev="$out/evidence"
mkdir -p "$ev/ui"
npm run typecheck >"$ev/typecheck.log"
npm test >"$ev/legacy.log"
npm run build >>"$ev/legacy.log"
python3 docs/013-a/review.py tests/013/inputs tests/013/frames > "$ev/inputs.log"
node tests/013/domain.mjs "$ev" >"$ev/domain.log"
node tests/013/corrections.mjs >"$ev/corrections.log"
node tests/013/policy.mjs >"$ev/policy.log"
node tests/013/limits.mjs >"$ev/limits.log"
node tests/013/ui/frames.mjs >"$ev/reader.log"
# Avoid simultaneous browser startups during the reader's six-second readiness window.
(time node tests/013/ui/browser.mjs "$site" "$ev/ui") >"$ev/ui.log" 2>&1
status=0
pids=()
for t in circuits storage-limits readers worker layout exchange branches storage private memory lost;do
 (time node "tests/013/$t.mjs" "$site" "$ev/$t") >"$ev/$t.log" 2>&1 &
 pids+=("$!")
 sleep 1
 if (( ${#pids[@]} >= 6 ));then
  wait -n -p finished || status=1
  remaining=()
  for pid in "${pids[@]}";do if [[ "$pid" != "$finished" ]];then remaining+=("$pid");fi;done
  pids=("${remaining[@]}")
 fi
done
for pid in "${pids[@]}";do wait "$pid" || status=1;done
for f in "$ev"/*.log;do echo "$f";head -2 "$f";done
python3 tests/013/compare.py "$ev/worker" | tee "$ev/comparison.log"
exit "$status"
