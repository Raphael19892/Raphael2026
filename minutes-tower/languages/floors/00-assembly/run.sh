#!/bin/sh
set -e
nasm -f elf64 -o "$OUT/mosaic.o" mosaic.asm
ld -z noexecstack -o "$OUT/mosaic" "$OUT/mosaic.o"
exec "$OUT/mosaic"
