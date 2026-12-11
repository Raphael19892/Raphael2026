// Shared-memory tiled matrix multiply on an NVIDIA GPU. Usage: matmul N
// Requires nvcc and a CUDA-capable GPU; not testable in this repo's CI container.
#include <cstdio>
#include <cstdlib>
#include <vector>

#define TILE 16
#define CHECK(x) do { cudaError_t e = (x); if (e != cudaSuccess) { \
    std::fprintf(stderr, "CUDA error: %s\n", cudaGetErrorString(e)); return 1; } } while (0)

__global__ void matmul(const double *a, const double *b, double *c, int n) {
    __shared__ double sa[TILE][TILE], sb[TILE][TILE];
    int row = blockIdx.y * TILE + threadIdx.y, col = blockIdx.x * TILE + threadIdx.x;
    double acc = 0.0;
    for (int t = 0; t < (n + TILE - 1) / TILE; t++) {
        int ac = t * TILE + threadIdx.x, br = t * TILE + threadIdx.y;
        sa[threadIdx.y][threadIdx.x] = (row < n && ac < n) ? a[row * n + ac] : 0.0;
        sb[threadIdx.y][threadIdx.x] = (br < n && col < n) ? b[br * n + col] : 0.0;
        __syncthreads();
        for (int k = 0; k < TILE; k++) acc += sa[threadIdx.y][k] * sb[k][threadIdx.x];
        __syncthreads();
    }
    if (row < n && col < n) c[row * n + col] = acc;
}

int main(int argc, char **argv) {
    if (argc != 2) { std::fprintf(stderr, "usage: %s N\n", argv[0]); return 1; }
    int n = std::atoi(argv[1]);
    if (n <= 0) { std::fprintf(stderr, "N must be positive\n"); return 1; }
    size_t bytes = sizeof(double) * n * n;
    std::vector<double> a(n * n), b(n * n), c(n * n);
    for (long k = 0; k < (long)n * n; k++) { a[k] = (k % 7) / 7.0; b[k] = (k % 5) / 5.0; }
    double *da, *db, *dc;
    CHECK(cudaMalloc(&da, bytes)); CHECK(cudaMalloc(&db, bytes)); CHECK(cudaMalloc(&dc, bytes));
    CHECK(cudaMemcpy(da, a.data(), bytes, cudaMemcpyHostToDevice));
    CHECK(cudaMemcpy(db, b.data(), bytes, cudaMemcpyHostToDevice));
    dim3 block(TILE, TILE), grid((n + TILE - 1) / TILE, (n + TILE - 1) / TILE);
    // Untimed warm-up launch: loads the kernel module (lazy loading) before timing.
    matmul<<<grid, block>>>(da, db, dc, n);
    CHECK(cudaDeviceSynchronize());
    cudaEvent_t e0, e1;
    cudaEventCreate(&e0); cudaEventCreate(&e1);
    cudaEventRecord(e0);
    matmul<<<grid, block>>>(da, db, dc, n);
    cudaEventRecord(e1);
    CHECK(cudaEventSynchronize(e1));
    CHECK(cudaGetLastError());
    float ms = 0; cudaEventElapsedTime(&ms, e0, e1);
    CHECK(cudaMemcpy(c.data(), dc, bytes, cudaMemcpyDeviceToHost));
    double sum = 0.0;
    for (double v : c) sum += v;
    std::printf("%.9f %.17g\n", ms / 1000.0, sum);
    cudaFree(da); cudaFree(db); cudaFree(dc);
    return 0;
}
