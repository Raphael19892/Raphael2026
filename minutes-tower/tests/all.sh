#!/usr/bin/env bash
# Runs every check of the page. The pictures first and the hands after them, so that the machine is never asked to draw
# for more than three browsers at once. A little over a minute.
cd "$(dirname "$0")/.." || exit 1; out=$(mktemp -d); bad=0; declare -A job
run() { local name=$1; shift; "$@" >"$out/$name" 2>&1 & job[$name]=$!; }
finish() { for name in "$@"; do if wait "${job[$name]}"; then echo "pass  $name: $(tail -1 "$out/$name")"; else bad=1; echo "FAIL  $name"; grep -v '^ok' "$out/$name" | tail -12; fi; done; }
run data python3 tests/data.py; for k in 1 2 3; do run "page$k" node tests/page.mjs "$k/3"; done; finish data page1 page2 page3
run hands node tests/hands.mjs; run races node tests/races.mjs; finish hands races
rm -r "$out"; exit $bad
