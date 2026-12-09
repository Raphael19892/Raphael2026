//! Game state, the arcade flight model, rings and scoring.

use crate::audio::Audio;
use crate::terrain;
use std::collections::VecDeque;
use std::path::PathBuf;

pub const RING_R: f64 = 16.0;
pub const RING_T: f64 = 1.4;
pub const RING_COUNT: usize = 6;
/// Focal length (bigger = narrower view).
pub const FOV: f64 = 1.55;

#[derive(Clone, Copy, Default, Debug)]
pub struct Vec3 {
    pub x: f64,
    pub y: f64,
    pub z: f64,
}

impl Vec3 {
    pub const fn new(x: f64, y: f64, z: f64) -> Self {
        Vec3 { x, y, z }
    }
    pub fn dot(self, o: Vec3) -> f64 {
        self.x * o.x + self.y * o.y + self.z * o.z
    }
}

impl std::ops::Sub for Vec3 {
    type Output = Vec3;
    fn sub(self, o: Vec3) -> Vec3 {
        Vec3::new(self.x - o.x, self.y - o.y, self.z - o.z)
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Ring {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub yaw: f64,
}

/// What the player asks for this frame, merged from keyboard, mouse and
/// gamepad; each axis in -1..1.
#[derive(Clone, Copy, Default)]
pub struct Controls {
    pub steer_x: f64,
    pub steer_y: f64,
    pub boost: bool,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Mode {
    Title,
    Playing,
    Crashing,
    Over,
}

/// xorshift64* — small, fast, good enough for gameplay randomness.
struct Rng(u64);

impl Rng {
    fn seeded() -> Self {
        let t = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos() as u64)
            .unwrap_or(0x9E37_79B9_7F4A_7C15);
        Rng(t | 1)
    }
    fn next(&mut self) -> f64 {
        self.0 ^= self.0 >> 12;
        self.0 ^= self.0 << 25;
        self.0 ^= self.0 >> 27;
        (self.0.wrapping_mul(0x2545_F491_4F6C_DD1D) >> 11) as f64 / (1u64 << 53) as f64
    }
    fn range(&mut self, a: f64, b: f64) -> f64 {
        a + self.next() * (b - a)
    }
}

fn lerp(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}

fn wrap_angle(a: f64) -> f64 {
    a.sin().atan2(a.cos())
}

pub struct Game {
    pub mode: Mode,
    pub paused: bool,
    /// Let the autopilot fly during play (demo / testing).
    pub autoplay: bool,
    pub invert: bool,

    pub pos: Vec3,
    pub yaw: f64,
    pub pitch: f64,
    pub roll: f64,
    pub speed: f64,
    pub fwd: Vec3,
    pub right: Vec3,
    pub up: Vec3,

    pub rings: VecDeque<Ring>,
    pub rings_passed: i32,
    pub combo: i32,
    pub best: i64,
    pub score: f64,
    pub dist: f64,
    pub time_left: f64,
    pub energy: f64,
    pub boosting: bool,
    pub warning: bool,
    pub new_best: bool,

    /// Time of day: 0.25 sunrise, 0.5 noon, 0.75 sunset.
    pub tod: f64,
    pub clock: f64,
    pub flash: f64,
    pub shake: f64,
    pub crash_t: f64,

    pub toast_text: String,
    pub toast_t: f64,
    pub over_title: String,

    pub audio: Audio,
    best_path: PathBuf,
    rng: Rng,
    in_x: f64,
    in_y: f64,
    in_boost: bool,
    warn_t: f64,
    pending_toast: String,
    pending_t: f64,
}

impl Game {
    pub fn new(audio: Audio, best_path: PathBuf) -> Self {
        let best = std::fs::read_to_string(&best_path)
            .ok()
            .and_then(|s| s.trim().parse().ok())
            .unwrap_or(0);
        let mut g = Game {
            mode: Mode::Title,
            paused: false,
            autoplay: false,
            invert: false,
            pos: Vec3::default(),
            yaw: 0.0,
            pitch: 0.0,
            roll: 0.0,
            speed: 70.0,
            fwd: Vec3::new(0.0, 0.0, 1.0),
            right: Vec3::new(1.0, 0.0, 0.0),
            up: Vec3::new(0.0, 1.0, 0.0),
            rings: VecDeque::with_capacity(RING_COUNT),
            rings_passed: 0,
            combo: 0,
            best,
            score: 0.0,
            dist: 0.0,
            time_left: 20.0,
            energy: 1.0,
            boosting: false,
            warning: false,
            new_best: false,
            tod: 0.29,
            clock: 0.0,
            flash: 0.0,
            shake: 0.0,
            crash_t: 0.0,
            toast_text: String::new(),
            toast_t: 0.0,
            over_title: String::new(),
            audio,
            best_path,
            rng: Rng::seeded(),
            in_x: 0.0,
            in_y: 0.0,
            in_boost: false,
            warn_t: 0.0,
            pending_toast: String::new(),
            pending_t: -1.0,
        };
        g.reset_flight();
        g.update_basis();
        g
    }

    pub fn level(&self) -> i32 {
        1 + self.rings_passed / 5
    }

    fn base_speed(&self) -> f64 {
        (70.0 + f64::from(self.level() - 1) * 7.0).min(150.0)
    }

    // ------------------------------------------------------------ rings

    fn make_ring(&mut self, prev: Ring) -> Ring {
        let yaw = prev.yaw + self.rng.range(-0.65, 0.65);
        let d = 200.0 + self.base_speed() * 1.8 + self.rng.range(0.0, 90.0);
        let (x, z) = (prev.x + yaw.sin() * d, prev.z + yaw.cos() * d);
        // keep the hoop clear of the ground, and the path from the last ring clear too
        let (rx, rz) = (yaw.cos(), -yaw.sin());
        let ground_max = [-1.0, -0.5, 0.0, 0.5, 1.0]
            .iter()
            .map(|s| terrain::ground(x + rx * s * RING_R * 1.4, z + rz * s * RING_R * 1.4))
            .fold(0.0, f64::max);
        let path = (1..10)
            .map(|i| {
                let k = f64::from(i) / 10.0;
                terrain::ground(lerp(prev.x, x, k), lerp(prev.z, z, k))
            })
            .fold(0.0, f64::max);
        let y = (ground_max + RING_R + self.rng.range(10.0, 55.0)).max(path + 22.0).max(24.0);
        Ring { x, y: y.min(640.0), z, yaw }
    }

    fn advance_ring(&mut self) {
        self.rings.pop_front();
        let last = *self.rings.back().expect("rings never empty");
        let r = self.make_ring(last);
        self.rings.push_back(r);
    }

    fn reset_flight(&mut self) {
        // spawn over open water / lowland so the first seconds are calm
        let (mut sx, mut sz) = (0.0, 0.0);
        for _ in 0..200 {
            let x = self.rng.range(-20000.0, 20000.0);
            let z = self.rng.range(-20000.0, 20000.0);
            if (0..6).all(|k| terrain::ground(x, z + f64::from(k) * 60.0) <= 40.0) {
                sx = x;
                sz = z;
                break;
            }
        }
        self.pos = Vec3::new(sx, 110.0, sz);
        self.yaw = 0.0;
        self.pitch = 0.0;
        self.roll = 0.0;
        self.speed = 70.0;
        self.rings.clear();
        let mut prev = Ring { x: sx, y: 110.0, z: sz, yaw: 0.0 };
        for _ in 0..RING_COUNT {
            prev = self.make_ring(prev);
            self.rings.push_back(prev);
        }
    }

    // ------------------------------------------------------------ lifecycle

    pub fn start(&mut self) {
        self.rings_passed = 0;
        self.combo = 0;
        self.score = 0.0;
        self.dist = 0.0;
        self.time_left = 20.0;
        self.energy = 1.0;
        self.flash = 0.0;
        self.shake = 0.0;
        self.toast_t = 0.0;
        self.pending_t = -1.0;
        self.reset_flight();
        self.mode = Mode::Playing;
        self.paused = false;
        self.audio.set_paused(false);
    }

    pub fn toggle_pause(&mut self) {
        if self.mode != Mode::Playing {
            return;
        }
        self.paused = !self.paused;
        self.audio.set_paused(self.paused);
    }

    pub fn toast(&mut self, text: impl Into<String>) {
        self.toast_text = text.into();
        self.toast_t = 1.1;
    }

    fn crash(&mut self) {
        if self.mode != Mode::Playing {
            return;
        }
        self.mode = Mode::Crashing;
        self.crash_t = 0.0;
        self.flash = 0.85;
        self.shake = 1.0;
        self.warning = false;
        self.audio.crash();
    }

    fn end_game(&mut self, reason: &str) {
        self.mode = Mode::Over;
        self.warning = false;
        self.over_title = reason.to_string();
        let s = self.score as i64;
        self.new_best = s > self.best && s > 0;
        if s > self.best {
            self.best = s;
            if let Err(e) = std::fs::write(&self.best_path, s.to_string()) {
                eprintln!("could not save best score: {e}");
            }
        }
    }

    // ------------------------------------------------------------ flight

    fn update_basis(&mut self) {
        let (sp, cp) = self.pitch.sin_cos();
        let (sy, cy) = self.yaw.sin_cos();
        let f = Vec3::new(sy * cp, sp, cy * cp);
        let r0 = Vec3::new(cy, 0.0, -sy); // cross(worldUp, f), normalised
        let u0 = Vec3::new(f.y * r0.z - f.z * r0.y, f.z * r0.x - f.x * r0.z, f.x * r0.y - f.y * r0.x);
        let (sr, cr) = (self.roll * 0.7).sin_cos();
        self.fwd = f;
        self.right = Vec3::new(r0.x * cr - u0.x * sr, r0.y * cr - u0.y * sr, r0.z * cr - u0.z * sr);
        self.up = Vec3::new(u0.x * cr + r0.x * sr, u0.y * cr + r0.y * sr, u0.z * cr + r0.z * sr);
    }

    fn steer(&mut self, dt: f64, c: &Controls) {
        let y = if self.invert { -c.steer_y } else { c.steer_y };
        let k = (dt * 8.0).min(1.0);
        self.in_x = lerp(self.in_x, c.steer_x.clamp(-1.0, 1.0), k);
        self.in_y = lerp(self.in_y, y.clamp(-1.0, 1.0), k);
        self.in_boost = c.boost;
    }

    fn autopilot(&mut self) {
        let t = self.rings[0];
        let (dx, dy, dz) = (t.x - self.pos.x, t.y - self.pos.y, t.z - self.pos.z);
        self.in_x = (wrap_angle(dx.atan2(dz) - self.yaw) * 2.2).clamp(-1.0, 1.0);
        self.in_y = ((dy.atan2(dx.hypot(dz)) - self.pitch) * 3.0).clamp(-1.0, 1.0);
        let ahead = terrain::ground(self.pos.x + self.fwd.x * 80.0, self.pos.z + self.fwd.z * 80.0);
        if self.pos.y - ahead < 45.0 {
            self.in_y = 1.0;
        }
        self.in_boost = false;
    }

    fn fly(&mut self, dt: f64) -> Vec3 {
        self.roll = lerp(self.roll, self.in_x * 1.05, (dt * 3.5).min(1.0));
        self.yaw += self.roll * 1.05 * dt;
        self.pitch += self.in_y * 1.3 * dt;
        if self.in_y.abs() < 0.05 {
            self.pitch *= 1.0 - (dt * 0.6).min(1.0); // gentle auto-level
        }
        if self.pos.y > 720.0 {
            self.pitch = self.pitch.min(-0.05); // thin-air ceiling
        }
        self.pitch = self.pitch.clamp(-1.15, 1.15);

        self.boosting = self.in_boost && self.energy > 0.02 && self.mode == Mode::Playing;
        self.energy = if self.boosting {
            (self.energy - dt * 0.28).max(0.0)
        } else {
            (self.energy + dt * 0.07).min(1.0)
        };

        let target = self.base_speed() * if self.boosting { 1.65 } else { 1.0 };
        self.speed += -self.pitch.sin() * 30.0 * dt; // diving speeds you up
        self.speed = lerp(self.speed, target, (dt * if self.boosting { 1.6 } else { 0.6 }).min(1.0));
        self.speed = self.speed.clamp(35.0, 240.0);

        self.update_basis();
        let prev = self.pos;
        let step = self.speed * dt;
        self.pos.x += self.fwd.x * step;
        self.pos.y += self.fwd.y * step;
        self.pos.z += self.fwd.z * step;
        prev
    }

    fn missed(&mut self) {
        if self.mode == Mode::Playing {
            self.combo = 0;
            self.audio.miss();
            self.toast("MISSED");
        }
    }

    fn check_rings(&mut self, prev: Vec3) {
        let ring = self.rings[0];
        let n = Vec3::new(ring.yaw.sin(), 0.0, ring.yaw.cos());
        let c = Vec3::new(ring.x, ring.y, ring.z);
        let (d0, d1) = ((prev - c).dot(n), (self.pos - c).dot(n));

        if d0 < 0.0 && d1 >= 0.0 {
            // where did we cross the ring's plane?
            let k = d0 / (d0 - d1);
            let hit = Vec3::new(
                lerp(prev.x, self.pos.x, k) - c.x,
                lerp(prev.y, self.pos.y, k) - c.y,
                lerp(prev.z, self.pos.z, k) - c.z,
            );
            let along = hit.dot(n);
            let radial = (hit.x - n.x * along).hypot(hit.y).hypot(hit.z - n.z * along);
            if radial < RING_R - RING_T * 0.3 {
                if self.mode == Mode::Playing {
                    self.combo += 1;
                    self.rings_passed += 1;
                    let bonus = (7.0 - f64::from(self.level() - 1) * 0.35).max(3.2);
                    self.time_left = (self.time_left + bonus).min(60.0);
                    self.score += 100.0 * f64::from(self.combo);
                    self.energy = (self.energy + 0.25).min(1.0);
                    self.audio.ring(self.combo - 1);
                    let mut t = format!("+{}", 100 * self.combo);
                    if self.combo > 1 {
                        t += &format!("  *{}", self.combo);
                    }
                    self.toast(t);
                    if self.rings_passed % 5 == 0 {
                        self.pending_toast = format!("LEVEL {}", self.level());
                        self.pending_t = 0.7;
                    }
                }
            } else {
                self.missed();
            }
            self.advance_ring();
        } else if d1 > 40.0 || (self.pos.x - c.x).hypot(self.pos.z - c.z) > 1800.0 {
            // flew past without crossing (went around it): skip it
            self.missed();
            self.advance_ring();
        }
    }

    // ------------------------------------------------------------ frame

    pub fn update(&mut self, dt: f64, c: &Controls) {
        if self.paused {
            return;
        }
        self.clock += dt;
        self.tod = (self.tod + dt / 300.0).rem_euclid(1.0); // a full day every five minutes

        match self.mode {
            Mode::Playing => {
                if self.autoplay {
                    self.autopilot();
                } else {
                    self.steer(dt, c);
                }
                let prev = self.fly(dt);
                self.dist += self.speed * dt;
                self.score += self.speed * dt * 0.05;
                self.time_left -= dt;
                self.check_rings(prev);
                let g = terrain::height(self.pos.x, self.pos.z);
                if self.pos.y < g.max(0.0) + 1.5 {
                    self.crash();
                } else if self.time_left <= 0.0 {
                    self.time_left = 0.0;
                    self.end_game("OUT OF TIME");
                } else {
                    // ground proximity warning
                    let look = self.speed * 1.5;
                    let ahead = terrain::ground(self.pos.x + self.fwd.x * look, self.pos.z + self.fwd.z * look);
                    self.warning = self.pos.y - g.max(ahead).max(0.0) < 28.0 && self.fwd.y < 0.1;
                    if self.warning {
                        self.warn_t -= dt;
                        if self.warn_t <= 0.0 {
                            self.audio.warn();
                            self.warn_t = 0.4;
                        }
                    }
                }
                self.audio.wind(self.speed, true);
            }
            Mode::Crashing => {
                self.crash_t += dt;
                if self.crash_t > 1.3 {
                    self.end_game("CRASHED");
                }
            }
            Mode::Title | Mode::Over => {
                // the world keeps flying by on autopilot
                self.autopilot();
                let prev = self.fly(dt);
                self.check_rings(prev);
                let g = terrain::ground(self.pos.x, self.pos.z);
                if self.pos.y < g + 8.0 {
                    self.pos.y = g + 60.0;
                    self.pitch = 0.3;
                }
                self.audio.wind(self.speed, false);
            }
        }

        self.flash = (self.flash - dt * 1.2).max(0.0);
        self.shake = (self.shake - dt * 1.5).max(0.0);
        if self.toast_t > 0.0 {
            self.toast_t -= dt;
        }
        if self.pending_t > 0.0 {
            self.pending_t -= dt;
            if self.pending_t <= 0.0 {
                let t = std::mem::take(&mut self.pending_toast);
                self.toast(t);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn game() -> Game {
        let path = std::env::temp_dir().join(format!("skyward_test_best_{}.txt", std::process::id()));
        let _ = std::fs::remove_file(&path);
        Game::new(Audio::silent(), path)
    }

    #[test]
    fn rings_are_above_ground() {
        let g = game();
        assert_eq!(g.rings.len(), RING_COUNT);
        for r in &g.rings {
            assert!(r.y - RING_R > terrain::ground(r.x, r.z), "ring {r:?} touches the ground");
        }
    }

    #[test]
    fn autopilot_passes_rings() {
        let mut g = game();
        g.start();
        g.autoplay = true;
        let c = Controls::default();
        for _ in 0..60 * 60 {
            g.update(1.0 / 60.0, &c);
            if g.mode != Mode::Playing {
                break;
            }
        }
        assert!(g.rings_passed >= 3, "only passed {} rings", g.rings_passed);
    }

    #[test]
    fn running_out_of_time_ends_the_game() {
        let mut g = game();
        g.start();
        g.time_left = 0.01;
        g.update(1.0 / 60.0, &Controls::default());
        assert!(matches!(g.mode, Mode::Over | Mode::Crashing));
    }
}
