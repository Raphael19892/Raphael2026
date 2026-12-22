#!/usr/bin/env bash
# Every check, in about a minute: never more than three browsers at once.
cd "$(dirname "$0")/.." || exit 1; out=$(mktemp -d); bad=0; declare -A job
run() { local name=$1; shift; "$@" >"$out/$name" 2>&1 & job[$name]=$!; }
finish() { for name in "$@"; do if wait "${job[$name]}"; then echo "pass  $name: $(tail -1 "$out/$name")"; else bad=1; echo "FAIL  $name"; grep -v '^ok' "$out/$name" | tail -12; fi; done; }
run life node tests/life.mjs; for k in 1 2 3; do run "hands$k" node tests/hands.mjs "$k/3"; done; finish life hands1 hands2 hands3
for k in 1 2; do run "page$k" node tests/page.mjs "$k/2"; done; finish page1 page2
rm -r "$out"; exit $bad
