#!/bin/sh
src=$PWD/paper.vhdl
cd "$OUT" && ghdl -a --std=08 "$src" && ghdl --elab-run --std=08 paper
