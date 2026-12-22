#!/usr/bin/env bash
# Runs every check of the page, side by side. About a minute.
cd "$(dirname "$0")/.." || exit 1; out=$(mktemp -d); declare -A job
run() { local name=$1; shift; "$@" >"$out/$name" 2>&1 & job[$name]=$!; }
run data python3 tests/data.py; run hands node tests/hands.mjs; run races node tests/races.mjs; for k in 1 2 3; do run "page$k" node tests/page.mjs "$k/3"; done
bad=0; for name in data hands races page1 page2 page3; do if wait "${job[$name]}"; then echo "pass  $name: $(tail -1 "$out/$name")"; else bad=1; echo "FAIL  $name"; tail -12 "$out/$name"; fi; done
rm -r "$out"; exit $bad
