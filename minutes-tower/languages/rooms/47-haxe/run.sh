# Haxe modules are capitalised, so give it a copy named after its class inside $OUT.
cp paper.hx "$OUT/Paper.hx" && haxe -cp "$OUT" --main Paper --interp
