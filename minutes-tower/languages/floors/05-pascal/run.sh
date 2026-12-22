#!/bin/sh
set -e
fpc -v0 -O1 -FE"$OUT" -FU"$OUT" mosaic.pas >&2
exec "$OUT/mosaic"
