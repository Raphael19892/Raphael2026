// i-k-j loop order matrix multiply on Float64Array. Usage: node matmul.js N
const n = Number.parseInt(process.argv[2], 10);
if (!(n > 0)) { console.error("usage: node matmul.js N (N > 0)"); process.exit(1); }
const a = new Float64Array(n * n), b = new Float64Array(n * n), c = new Float64Array(n * n);
for (let k = 0; k < n * n; k++) { a[k] = (k % 7) / 7; b[k] = (k % 5) / 5; }
const t0 = process.hrtime.bigint();
for (let i = 0; i < n; i++)
  for (let k = 0; k < n; k++) {
    const aik = a[i * n + k], ro = i * n, bo = k * n;
    for (let j = 0; j < n; j++) c[ro + j] += aik * b[bo + j];
  }
const secs = Number(process.hrtime.bigint() - t0) / 1e9;
let sum = 0;
for (let k = 0; k < n * n; k++) sum += c[k];
console.log(`${secs.toFixed(9)} ${sum.toPrecision(17)}`);
