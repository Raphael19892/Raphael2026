#!/bin/sh
gcc -std=c11 -O2 -Wall -Wextra -o "$OUT/mosaic" mosaic.c && exec "$OUT/mosaic"
