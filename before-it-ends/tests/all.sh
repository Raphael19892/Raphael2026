#!/usr/bin/env bash
# Every check, in under a minute: never more than three browsers at once.
cd "$(dirname "$0")/.." || exit 1; out=$(mktemp -d); bad=0; declare -A job
run() { local name=$1; shift; "$@" >"$out/$name" 2>&1 & job[$name]=$!; }
finish() { for name in "$@"; do if wait "${job[$name]}"; then echo "pass  $name: $(tail -1 "$out/$name")"; else bad=1; echo "FAIL  $name"; grep -v '^ok' "$out/$name" | tail -12; fi; done; }
run logic node tests/logic.mjs; for k in 1 2 3; do run "flow$k" node tests/flow.mjs "$k/3"; done; finish logic flow1 flow2 flow3
for k in 1 2 3; do run "look$k" node tests/look.mjs "$k/3"; done; finish look1 look2 look3
run frame node tests/frame.mjs; finish frame
rm -r "$out"; exit $bad
