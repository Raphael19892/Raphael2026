#!/bin/sh
set -e
gfortran -O1 -std=f2008 -Wall -J "$OUT" -o "$OUT/mosaic" mosaic.f90
exec "$OUT/mosaic"
