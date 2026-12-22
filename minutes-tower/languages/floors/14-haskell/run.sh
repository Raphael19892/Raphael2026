#!/bin/sh
set -e
ghc -v0 -outputdir "$OUT" -o "$OUT/mosaic" mosaic.hs
exec "$OUT/mosaic"
