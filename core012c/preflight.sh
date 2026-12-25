#!/usr/bin/env bash
set -euo pipefail
out=$(realpath "$1")
cd "$(dirname "$0")/.."
site="$out/extracted"
(cd "$site"; sha256sum --quiet -c "$out/ASSETS.sha256")
mkdir "$out/evidence"
ev="$out/evidence"
npm test > "$ev/legacy.log"
npm run build >> "$ev/legacy.log"
node tests/012-c/policy.mjs | tee "$ev/policy.log"
pids=()
for test in circuits layout worker storage readers memory lost binding;do
  if [[ $test = binding ]];then
    node tests/012-c-binding/check.mjs "$ev/binding" >"$ev/binding.log" 2>&1 &
  else
    node "tests/012-c/$test.mjs" "$site" "$ev/$test" >"$ev/$test.log" 2>&1 &
  fi
  pids+=("$!")
done
status=0
for pid in "${pids[@]}";do wait "$pid" || status=1; done
for f in "$ev"/*.log;do echo "$f";head -2 "$f"; done
exit "$status"
