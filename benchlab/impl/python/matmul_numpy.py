"""NumPy matrix multiply (calls an optimized BLAS library). Usage: matmul_numpy.py N"""
import sys
import time

import numpy as np


def main():
    try:
        n = int(sys.argv[1])
    except (IndexError, ValueError):
        n = -1
    if n <= 0:
        sys.exit("usage: matmul_numpy.py N (N > 0)")
    idx = np.arange(n * n, dtype=np.int64).reshape(n, n)
    a, b = (idx % 7) / 7.0, (idx % 5) / 5.0
    t0 = time.perf_counter()
    c = a @ b
    secs = time.perf_counter() - t0
    print(f"{secs:.9f} {float(c.sum()):.17g}")


if __name__ == "__main__":
    main()
