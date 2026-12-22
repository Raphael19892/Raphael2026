#!/bin/sh
src=$PWD/paper.lg
cd "$OUT" && HOME="$OUT" xvfb-run -a ucblogo "$src" </dev/null >/dev/null 2>&1
cat "$OUT/paper.txt"
