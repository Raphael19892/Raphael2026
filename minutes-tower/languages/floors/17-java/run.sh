#!/bin/sh
set -e
javac -d "$OUT" mosaic.java
exec java -cp "$OUT" CoffeeBreak
