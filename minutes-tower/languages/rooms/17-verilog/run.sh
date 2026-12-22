iverilog -o "$OUT/paper.vvp" paper.v >&2 && exec vvp -n "$OUT/paper.vvp"
