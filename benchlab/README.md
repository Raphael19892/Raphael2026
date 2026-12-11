# Matrix Multiply Benchmark Lab

The same N×N matrix multiplication (the core operation of neural networks), written in
8 languages. Each version is checked against NumPy for correctness and timed; a dashboard
charts the results in GFLOPS (billions of floating-point operations per second).

| Version | Language | Technique |
|---|---|---|
| `c-naive` | C | plain triple loop (baseline) |
| `cpp-tiled` | C++ | cache blocking (64×64 tiles) |
| `rust-ikj` | Rust | i-k-j loop order (cache-friendly) |
| `go-parallel` | Go | rows split across all CPU cores |
| `java-ikj` | Java | i-k-j on the JVM |
| `js-ikj` | JavaScript | i-k-j on `Float64Array` (Node) |
| `python-pure` | Python | interpreted loops (N ≤ 128 only) |
| `python-numpy` | Python | NumPy → optimized BLAS library |
| `cuda-tiled` | CUDA | GPU kernel with 16×16 shared-memory tiles |

## Requirements
Python 3 with `numpy` (and `pytest` for tests). Each language runs if its tool is installed:
`gcc`, `g++`, `rustc`, `go`, `javac`/`java`, `node`, `nvcc`. Missing tools are skipped, not fatal.
CUDA needs an NVIDIA GPU plus the CUDA toolkit.

## Run
```bash
python3 benchlab/run.py                      # sizes 128 256 512, best of 3
python3 benchlab/run.py --sizes 256 1024 --repeats 5
```
This writes `benchlab/results.json` and prints a table.

## View the dashboard
```bash
python3 -m http.server 8000                  # from the repository root
# open http://localhost:8000/benchlab/dashboard/
```

## Tests
```bash
python3 -m pytest benchlab/tests -q
```

## Adding a language
Add a program under `impl/<lang>/` that takes `N` as its only argument, builds the inputs
`A[i][j] = ((i*N + j) % 7) / 7`, `B[i][j] = ((i*N + j) % 5) / 5`, times only the multiply,
and prints one line: `<seconds> <sum of all entries of C>`. Then add an entry to `IMPLS`
in `registry.py`.
