# Compile into $OUT, then run from there.
scalac -d "$OUT" paper.scala 1>&2 && scala -cp "$OUT" Paper
