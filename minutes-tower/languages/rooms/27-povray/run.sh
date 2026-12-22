#!/bin/sh
cp paper.pov "$OUT/" && cd "$OUT" && povray +Ipaper.pov +W8 +H8 -D -F >log.txt 2>&1 || { cat log.txt >&2; exit 1; }
cat tile.txt
