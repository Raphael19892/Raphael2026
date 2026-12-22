wat2wasm mosaic.wat -o "$OUT/mosaic.wasm"
node -e '
  const code = require("fs").readFileSync(process.argv[1]);
  const { memory, weave } = new WebAssembly.Instance(new WebAssembly.Module(code)).exports;
  weave();
  for (let y = 0; y < 24; y++) console.log(Buffer.from(memory.buffer, y * 960, 960).toString());
' "$OUT/mosaic.wasm"
