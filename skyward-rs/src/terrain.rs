//! The world's height field.
//!
//! A seeded 256x256 byte lattice is uploaded to the GPU, and the shader runs
//! the same maths, so collisions here match the pixels on screen. Seed and
//! constants are shared with the web and C++ editions: all three fly over
//! exactly the same world.

use std::sync::OnceLock;

pub const TSCALE: f64 = 0.0025;
pub const THEIGHT: f64 = 260.0;
pub const TOFF: f64 = 30.0;
pub const MARCH_OCT: usize = 6;
pub const SIZE: usize = 256;
pub const SEED: u32 = 20261209;

static NOISE: OnceLock<Vec<u8>> = OnceLock::new();

/// mulberry32, bit-for-bit the same as the JavaScript and C++ versions.
struct Mulberry32(u32);

impl Mulberry32 {
    fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6D2B_79F5);
        let a = self.0;
        let mut t = (a ^ (a >> 15)).wrapping_mul(1 | a);
        t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
        f64::from(t ^ (t >> 14)) / 4_294_967_296.0
    }
}

/// The noise lattice (generated on first use).
pub fn lattice() -> &'static [u8] {
    NOISE.get_or_init(|| {
        let mut r = Mulberry32(SEED);
        (0..SIZE * SIZE).map(|_| (r.next() * 256.0).floor() as u8).collect()
    })
}

#[inline]
fn lat(noise: &[u8], ix: i64, iz: i64) -> f64 {
    f64::from(noise[((ix & 255) | ((iz & 255) << 8)) as usize]) / 255.0 * 2.0 - 1.0
}

/// Value noise with analytic derivatives: (value, d/dx, d/dy).
#[inline]
fn noised(noise: &[u8], x: f64, y: f64) -> (f64, f64, f64) {
    let (px, py) = (x.floor(), y.floor());
    let (fx, fy) = (x - px, y - py);
    let (ux, uy) = (fx * fx * (3.0 - 2.0 * fx), fy * fy * (3.0 - 2.0 * fy));
    let (dux, duy) = (6.0 * fx * (1.0 - fx), 6.0 * fy * (1.0 - fy));
    let (ix, iy) = (px as i64, py as i64);
    let a = lat(noise, ix, iy);
    let b = lat(noise, ix + 1, iy);
    let c = lat(noise, ix, iy + 1);
    let d = lat(noise, ix + 1, iy + 1);
    let k = a - b - c + d;
    (
        a + (b - a) * ux + (c - a) * uy + k * ux * uy,
        dux * ((b - a) + k * uy),
        duy * ((c - a) + k * ux),
    )
}

/// Erosion-flavoured fBm: the derivatives damp detail on slopes.
pub fn height_oct(x: f64, z: f64, octaves: usize) -> f64 {
    let noise = lattice();
    let (mut px, mut py) = (x * TSCALE, z * TSCALE);
    let (mut a, mut b, mut dx, mut dy) = (0.0, 1.0, 0.0, 0.0);
    for _ in 0..octaves {
        let (n, nx, ny) = noised(noise, px, py);
        dx += nx;
        dy += ny;
        a += b * n / (1.0 + dx * dx + dy * dy);
        b *= 0.5;
        // GLSL mat2(0.8,-0.6,0.6,0.8) * p, then * 2
        let (rx, ry) = (0.8 * px + 0.6 * py, -0.6 * px + 0.8 * py);
        px = rx * 2.0;
        py = ry * 2.0;
    }
    THEIGHT * a + TOFF
}

pub fn height(x: f64, z: f64) -> f64 {
    height_oct(x, z, MARCH_OCT)
}

/// Height clamped at the water level (0).
pub fn ground(x: f64, z: f64) -> f64 {
    height(x, z).max(0.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Reference values produced by the web (JavaScript) and C++ editions.
    #[test]
    fn matches_other_editions() {
        let cases = [
            (0.0, 0.0, -465.816176471),
            (1234.5, -987.25, -28.716975802),
            (-20000.0, 15000.0, 130.504442830),
            (4738.53, 18662.63, -12.760925593),
            (-333.3, 77777.7, 6.223264903),
        ];
        for (x, z, want) in cases {
            let got = height(x, z);
            assert!((got - want).abs() < 1e-8, "height({x},{z}) = {got}, want {want}");
        }
    }
}
