tsc --strict --target es2020 --outDir "$OUT" paper.ts >&2 && node "$OUT/paper.js"
