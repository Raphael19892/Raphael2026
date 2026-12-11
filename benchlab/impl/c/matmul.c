/* Naive triple-loop matrix multiply (baseline). Usage: matmul N */
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

int main(int argc, char **argv) {
    if (argc != 2) { fprintf(stderr, "usage: %s N\n", argv[0]); return 1; }
    int n = atoi(argv[1]);
    if (n <= 0) { fprintf(stderr, "N must be positive\n"); return 1; }
    double *a = malloc(sizeof(double) * n * n), *b = malloc(sizeof(double) * n * n),
           *c = calloc((size_t)n * n, sizeof(double));
    for (long k = 0; k < (long)n * n; k++) { a[k] = (k % 7) / 7.0; b[k] = (k % 5) / 5.0; }
    struct timespec t0, t1;
    clock_gettime(CLOCK_MONOTONIC, &t0);
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++) {
            double s = 0.0;
            for (int k = 0; k < n; k++) s += a[i * n + k] * b[k * n + j];
            c[i * n + j] = s;
        }
    clock_gettime(CLOCK_MONOTONIC, &t1);
    double sum = 0.0;
    for (long k = 0; k < (long)n * n; k++) sum += c[k];
    printf("%.9f %.17g\n", (t1.tv_sec - t0.tv_sec) + (t1.tv_nsec - t0.tv_nsec) / 1e9, sum);
    free(a); free(b); free(c);
    return 0;
}
