#include "terrain.hpp"

#include <algorithm>
#include <cmath>

namespace terrain {
static uint8_t NOISE[SIZE * SIZE];

// mulberry32, bit-for-bit the same as the JavaScript version.
struct Mulberry32 {
  uint32_t a;
  double next() {
    a += 0x6D2B79F5u;
    uint32_t t = (a ^ (a >> 15)) * (1u | a);
    t = (t + ((t ^ (t >> 7)) * (61u | t))) ^ t;
    return double(t ^ (t >> 14)) / 4294967296.0;
  }
};

void init(uint32_t seed) {
  Mulberry32 r{seed};
  for (auto& v : NOISE) v = uint8_t(std::floor(r.next() * 256.0));
}

const uint8_t* lattice() { return NOISE; }

static inline double lat(int ix, int iz) {
  return NOISE[(ix & 255) | ((iz & 255) << 8)] / 255.0 * 2.0 - 1.0;
}

// Value noise with analytic derivatives: returns value, d/dx, d/dy.
static inline void noised(double x, double y, double out[3]) {
  double px = std::floor(x), py = std::floor(y);
  double fx = x - px, fy = y - py;
  double ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  double dux = 6 * fx * (1 - fx), duy = 6 * fy * (1 - fy);
  int ix = int(px), iy = int(py);
  double a = lat(ix, iy), b = lat(ix + 1, iy), c = lat(ix, iy + 1), d = lat(ix + 1, iy + 1);
  double k = a - b - c + d;
  out[0] = a + (b - a) * ux + (c - a) * uy + k * ux * uy;
  out[1] = dux * ((b - a) + k * uy);
  out[2] = duy * ((c - a) + k * ux);
}

double height(double x, double z, int octaves) {
  double px = x * TSCALE, py = z * TSCALE, a = 0, b = 1, dx = 0, dy = 0, n[3];
  for (int i = 0; i < octaves; i++) {
    noised(px, py, n);
    dx += n[1];
    dy += n[2];
    a += b * n[0] / (1 + dx * dx + dy * dy);
    b *= 0.5;
    // GLSL mat2(0.8,-0.6,0.6,0.8) * p, then * 2
    double nx = 0.8 * px + 0.6 * py, ny = -0.6 * px + 0.8 * py;
    px = nx * 2;
    py = ny * 2;
  }
  return THEIGHT * a + TOFF;
}

double ground(double x, double z) { return std::max(height(x, z), 0.0); }
} // namespace terrain
