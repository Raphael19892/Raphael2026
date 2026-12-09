// The world's height field. The same 256x256 byte lattice is uploaded to
// the GPU, and the shader runs the same maths, so collisions on the CPU
// match the pixels on screen. Seed and constants match the web version,
// so both versions fly over the same world.
#pragma once
#include <cstdint>

namespace terrain {
constexpr double TSCALE = 0.0025;
constexpr double THEIGHT = 260.0;
constexpr double TOFF = 30.0;
constexpr int MARCH_OCT = 6;
constexpr int SIZE = 256;

void init(uint32_t seed = 20261209u);
const uint8_t* lattice(); // SIZE*SIZE bytes

double height(double x, double z, int octaves = MARCH_OCT);
// Height clamped at the water level (0).
double ground(double x, double z);
} // namespace terrain
