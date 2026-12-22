#!/bin/sh
source=$PWD/mosaic.adb
cd "$OUT" && gnatmake -q "$source" >&2 && exec ./mosaic
