#!/bin/sh
tex -interaction=batchmode -output-directory="$OUT" paper.tex >/dev/null && cat "$OUT/paper.txt"
