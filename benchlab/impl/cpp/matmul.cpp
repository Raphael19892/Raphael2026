// Cache-blocked (tiled) matrix multiply. Usage: matmul N
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <vector>

int main(int argc, char **argv) {
    if (argc != 2) { std::fprintf(stderr, "usage: %s N\n", argv[0]); return 1; }
    const int n = std::atoi(argv[1]);
    if (n <= 0) { std::fprintf(stderr, "N must be positive\n"); return 1; }
    const int T = 64;
    std::vector<double> a(n * n), b(n * n), c(n * n, 0.0);
    for (long k = 0; k < (long)n * n; k++) { a[k] = (k % 7) / 7.0; b[k] = (k % 5) / 5.0; }
    auto t0 = std::chrono::steady_clock::now();
    for (int ii = 0; ii < n; ii += T)
        for (int kk = 0; kk < n; kk += T)
            for (int jj = 0; jj < n; jj += T)
                for (int i = ii; i < std::min(ii + T, n); i++)
                    for (int k = kk; k < std::min(kk + T, n); k++) {
                        const double aik = a[i * n + k];
                        for (int j = jj; j < std::min(jj + T, n); j++) c[i * n + j] += aik * b[k * n + j];
                    }
    auto t1 = std::chrono::steady_clock::now();
    double sum = 0.0;
    for (double v : c) sum += v;
    std::printf("%.9f %.17g\n", std::chrono::duration<double>(t1 - t0).count(), sum);
    return 0;
}
