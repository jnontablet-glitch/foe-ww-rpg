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
node tests/013/policy.mjs >"$ev/policy.log"
node tests/013/limits.mjs >"$ev/limits.log"
node tests/013/ui/frames.mjs >"$ev/reader.log"
pids=()
for t in storage-limits circuits layout worker storage readers memory lost exchange private ui;do
 file="$t"
 if [[ $t == ui ]];then file=ui/browser;fi
 (time node "tests/013/$file.mjs" "$site" "$ev/$t") >"$ev/$t.log" 2>&1 &
 pids+=("$!")
done
status=0
for pid in "${pids[@]}";do wait "$pid" || status=1;done
for f in "$ev"/*.log;do echo "$f";head -2 "$f";done
python3 tests/013/compare.py "$ev/worker" | tee "$ev/comparison.log"
exit "$status"
