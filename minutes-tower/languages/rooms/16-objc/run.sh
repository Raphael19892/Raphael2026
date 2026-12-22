gcc -std=gnu11 -x objective-c paper.m -o "$OUT/paper" -lobjc >&2 && exec "$OUT/paper"
