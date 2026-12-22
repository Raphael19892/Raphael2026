#!/bin/sh
g++ -std=c++20 -O2 -Wall -Wextra -o "$OUT/mosaic" mosaic.cpp && exec "$OUT/mosaic"
