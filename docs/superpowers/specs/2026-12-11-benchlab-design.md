# Matrix Multiply Benchmark Lab — Design

## Intent
A research-scientist-style tool: run the same matrix multiplication (the core op of neural
networks) in many languages, verify the results agree, time them, and show the comparison on
a dashboard. Each language has a real job; no language is included just for show.

## Goals
- Same algorithm (C = A × B, float64, square N×N, deterministic inputs) in each language.
- One Python runner: builds, runs, checks correctness (checksum vs NumPy), records GFLOPS to JSON.
- Static HTML/JS dashboard that reads the JSON and charts the results.

## Non-goals
- Peak performance tuning (no BLAS in compiled versions, no SIMD intrinsics).
- Running CUDA here (no GPU); CUDA code is included and skipped when `nvcc` is missing.

## Approaches considered
1. **Polyglot benchmark with Python runner + HTML dashboard (picked):** each language does real work, everything except CUDA testable here.
2. One language per layer of a web app (Go backend, Rust service, ...): languages forced in, weaker research value.
3. Jupyter notebook only: single language, misses the request.

## Implementations
| Lang | Variant |
|---|---|
| C | naive triple loop (baseline) |
| C++ | cache-blocked (tiled) |
| Rust | i-k-j loop order |
| Go | goroutines split rows across cores |
| Java | i-k-j on JVM |
| JavaScript (Node) | i-k-j on Float64Array |
| Python | pure Python (small N only) and NumPy |
| CUDA | shared-memory tiled kernel (runs only with nvcc + GPU) |

## Interface contract (every implementation)
- CLI: `<program> N` ; inputs: `A[i][j] = ((i*N + j) % 7) / 7.0`, `B[i][j] = ((i*N + j) % 5) / 5.0`.
- Prints exactly one line: `<seconds> <checksum>` where checksum = sum of all C entries, timing covers multiply only.

## Layout
`benchlab/` — `impl/<lang>/`, `run.py`, `results.json`, `dashboard/index.html`, `README.md`.
Existing `index.html` (Block Jumper) is untouched.

## Builder's calls
Default sizes (N = 128, 256, 512; pure Python capped at 128), repeat count (best of 3), chart style.
