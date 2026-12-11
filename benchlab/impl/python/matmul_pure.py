"""Pure-Python triple loop (slow on purpose: shows interpreter overhead). Usage: matmul_pure.py N"""
import sys
import time


def main():
    try:
        n = int(sys.argv[1])
    except (IndexError, ValueError):
        n = -1
    if n <= 0:
        sys.exit("usage: matmul_pure.py N (N > 0)")
    a = [[((i * n + j) % 7) / 7.0 for j in range(n)] for i in range(n)]
    b = [[((i * n + j) % 5) / 5.0 for j in range(n)] for i in range(n)]
    t0 = time.perf_counter()
    c = [[0.0] * n for _ in range(n)]
    for i in range(n):
        ai, ci = a[i], c[i]
        for k in range(n):
            aik, bk = ai[k], b[k]
            for j in range(n):
                ci[j] += aik * bk[j]
    secs = time.perf_counter() - t0
    print(f"{secs:.9f} {sum(map(sum, c)):.17g}")


if __name__ == "__main__":
    main()
