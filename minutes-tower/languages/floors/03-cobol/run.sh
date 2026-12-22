#!/bin/sh
set -e
cobc -x -o "$OUT/mosaic" mosaic.cob >&2
exec "$OUT/mosaic"
