//! Everything drawn over the world: readouts, the glider, the ring pointer,
//! the steering pad and the title / game-over / pause screens.

use crate::game::{Game, Mode, Vec3, FOV, RING_R};
use crate::renderer::{Align, Color, Renderer};

const WHITE: Color = Color::rgba(1.0, 1.0, 1.0, 1.0);
const DIM: Color = Color::rgba(1.0, 1.0, 1.0, 0.7);
const GOLD: Color = Color::rgba(1.0, 0.82, 0.34, 1.0);
const RED: Color = Color::rgba(1.0, 0.35, 0.3, 1.0);
const CYAN: Color = Color::rgba(0.22, 0.82, 1.0, 1.0);
const MINT: Color = Color::rgba(0.54, 1.0, 0.82, 1.0);
const INK: Color = Color::rgba(0.06, 0.12, 0.19, 1.0);

#[derive(Clone, Copy, Default)]
pub struct PadState {
    pub active: bool,
    pub ox: f32,
    pub oy: f32,
    pub x: f32,
    pub y: f32,
    pub radius: f32,
}

fn with_commas(v: i64) -> String {
    let s = v.abs().to_string();
    let mut out = String::new();
    for (i, ch) in s.chars().enumerate() {
        if i > 0 && (s.len() - i).is_multiple_of(3) {
            out.push(',');
        }
        out.push(ch);
    }
    if v < 0 {
        format!("-{out}")
    } else {
        out
    }
}

/// Rotate + scale + translate helper for the glider and arrows.
#[derive(Clone, Copy)]
struct Xf {
    cx: f32,
    cy: f32,
    c: f32,
    s: f32,
    scale: f32,
}

impl Xf {
    fn new(cx: f32, cy: f32, angle: f32, scale: f32) -> Self {
        Xf { cx, cy, c: angle.cos(), s: angle.sin(), scale }
    }
    fn apply(&self, x: f32, y: f32) -> (f32, f32) {
        let (x, y) = (x * self.scale, y * self.scale);
        (self.cx + x * self.c - y * self.s, self.cy + x * self.s + y * self.c)
    }
}

fn poly_fan(r: &mut Renderer, xf: &Xf, pts: &[(f32, f32)], col: Color) {
    let (x0, y0) = xf.apply(pts[0].0, pts[0].1);
    for w in pts[1..].windows(2) {
        let (x1, y1) = xf.apply(w[0].0, w[0].1);
        let (x2, y2) = xf.apply(w[1].0, w[1].1);
        r.tri(x0, y0, x1, y1, x2, y2, col);
    }
}

fn draw_glider(r: &mut Renderer, g: &Game, w: f32, h: f32) {
    let s = w.min(h) * 0.075;
    let gx = w / 2.0;
    let gy = h * 0.64 - g.pitch as f32 * 18.0 * h / 720.0;
    let xf = Xf::new(gx, gy, g.roll as f32 * 0.35, s);

    if g.boosting {
        let (x, y) = xf.apply(0.0, 0.25);
        r.glow(x, y, s * 0.9, Color::rgba(0.47, 0.9, 1.0, 0.9));
    }
    // fan from the nose works for this outline
    let wing = [
        (0.0, -0.55),
        (1.25, 0.28),
        (1.18, 0.38),
        (0.18, 0.22),
        (0.0, 0.34),
        (-0.18, 0.22),
        (-1.18, 0.38),
        (-1.25, 0.28),
    ];
    let mut shadow = xf;
    shadow.cy += s * 0.08;
    poly_fan(r, &shadow, &wing, Color::rgba(0.0, 0.0, 0.0, 0.25));
    poly_fan(r, &xf, &wing, Color::rgba(0.96, 0.97, 0.98, 1.0));

    // shade the lower wing to suggest the bank
    let side = if g.roll > 0.0 { 1.0 } else { -1.0 };
    let half = [(0.0, -0.55), (side * 1.25, 0.28), (side * 1.18, 0.38), (side * 0.18, 0.22), (0.0, 0.34)];
    poly_fan(r, &xf, &half, Color::rgba(0.08, 0.16, 0.27, 0.18));

    // cyan trim and canopy
    for sd in [1.0, -1.0] {
        let (x0, y0) = xf.apply(sd * 0.35, 0.24);
        let (x1, y1) = xf.apply(sd * 1.15, 0.36);
        r.line(x0, y0, x1, y1, (s * 0.035).max(1.5), CYAN);
    }
    const N: usize = 20;
    let (cx, cy) = xf.apply(0.0, -0.12);
    for i in 0..N {
        let t0 = i as f32 / N as f32 * std::f32::consts::TAU;
        let t1 = (i + 1) as f32 / N as f32 * std::f32::consts::TAU;
        let (ax, ay) = xf.apply(t0.cos() * 0.07, -0.12 + t0.sin() * 0.2);
        let (bx, by) = xf.apply(t1.cos() * 0.07, -0.12 + t1.sin() * 0.2);
        r.tri(cx, cy, ax, ay, bx, by, Color::rgba(0.11, 0.17, 0.24, 1.0));
    }
}

fn draw_ring_pointer(r: &mut Renderer, g: &Game, w: f32, h: f32, k: f32) {
    let t = g.rings[0];
    let v = Vec3::new(t.x - g.pos.x, t.y - g.pos.y, t.z - g.pos.z);
    let (z, x, y) = (v.dot(g.fwd), v.dot(g.right), v.dot(g.up));
    let sx = (f64::from(w) / 2.0 + (x / z) * FOV * f64::from(h) / 2.0) as f32;
    let sy = (f64::from(h) / 2.0 - (y / z) * FOV * f64::from(h) / 2.0) as f32;
    let margin = 60.0 * k;
    let on_screen = z > 0.0 && sx > margin && sx < w - margin && sy > margin && sy < h - margin;
    if on_screen {
        let dist = v.dot(v).sqrt();
        let lift = (RING_R / z * FOV * f64::from(h) / 2.0) as f32 + 14.0 * k;
        let label = format!("{} M", dist as i64);
        r.text(&label, sx, sy - lift - 7.0 * 1.6 * k, 1.6 * k, WHITE.alpha(0.85), Align::Center, true);
        return;
    }
    let (mut dx, mut dy) = (sx - w / 2.0, sy - h / 2.0);
    if z <= 0.0 {
        dx = -dx;
        dy = -dy;
    }
    let ang = dy.atan2(dx);
    let rad = w.min(h) * 0.36;
    let xf = Xf::new(w / 2.0 + ang.cos() * rad, h / 2.0 + ang.sin() * rad, ang, k);
    let p: Vec<(f32, f32)> = [(16.0, 0.0), (-8.0, -11.0), (-3.0, 0.0), (-8.0, 11.0)]
        .iter()
        .map(|&(x, y)| xf.apply(x, y))
        .collect();
    let c = GOLD.alpha(0.95);
    r.tri(p[0].0, p[0].1, p[1].0, p[1].1, p[2].0, p[2].1, c);
    r.tri(p[0].0, p[0].1, p[2].0, p[2].1, p[3].0, p[3].1, c);
}

fn shade(r: &mut Renderer, w: f32, h: f32, alpha: f32) {
    r.rect(0.0, 0.0, w, h, Color::rgba(0.0, 0.0, 0.0, alpha));
}

fn button(r: &mut Renderer, label: &str, cx: f32, y: f32, px: f32, k: f32, pulse: f32) -> f32 {
    let bw = Renderer::text_width(label, px) + 58.0 * k;
    let bh = 7.0 * px + 32.0 * k;
    r.rect(cx - bw / 2.0, y, bw, bh, WHITE.alpha(0.92 * pulse));
    r.text(label, cx, y + 16.0 * k, px, INK, Align::Center, false);
    bh
}

fn draw_title(r: &mut Renderer, g: &Game, w: f32, h: f32, k: f32, gamepad: bool) {
    shade(r, w, h, 0.22);
    let big = (w / 52.0).min(13.0 * k);
    let mut y = h * 0.24;
    r.text("SKYWARD", w / 2.0, y, big, WHITE, Align::Center, true);
    y += 7.0 * big + 20.0 * k;
    r.text("GLIDE THROUGH AN ENDLESS WORLD", w / 2.0, y, 1.8 * k, WHITE.alpha(0.85), Align::Center, true);
    y += 50.0 * k;
    let pulse = 0.75 + 0.25 * (g.clock as f32 * 3.0).sin();
    let go = if gamepad { "PRESS A, SPACE OR CLICK TO FLY" } else { "PRESS SPACE OR CLICK TO FLY" };
    y += button(r, go, w / 2.0, y, 2.6 * k, k, pulse) + 40.0 * k;
    for line in [
        "WASD / ARROWS / MOUSE DRAG / LEFT STICK TO STEER",
        "SPACE, SHIFT, RIGHT MOUSE OR RIGHT TRIGGER TO BOOST",
        "FLY THROUGH THE GOLD RINGS TO GAIN TIME",
        "P PAUSE   M SOUND   I INVERT PITCH   F11 FULLSCREEN",
    ] {
        r.text(line, w / 2.0, y, 1.6 * k, WHITE.alpha(0.8), Align::Center, true);
        y += 24.0 * k;
    }
    if g.best > 0 {
        let best = format!("BEST {}", with_commas(g.best));
        r.text(&best, w / 2.0, y + 16.0 * k, 2.0 * k, GOLD, Align::Center, true);
    }
}

fn draw_over(r: &mut Renderer, g: &Game, w: f32, h: f32, k: f32) {
    shade(r, w, h, 0.35);
    let mut y = h * 0.24;
    r.text(&g.over_title, w / 2.0, y, 7.0 * k, WHITE, Align::Center, true);
    y += 49.0 * k + 18.0 * k;
    if g.new_best {
        r.text("NEW BEST", w / 2.0, y, 2.6 * k, GOLD, Align::Center, true);
    }
    y += 40.0 * k;
    let rows = [
        ("SCORE", with_commas(g.score as i64)),
        ("RINGS", g.rings_passed.to_string()),
        ("DISTANCE", format!("{:.2} KM", g.dist / 1000.0)),
        ("BEST", with_commas(g.best)),
    ];
    for (label, value) in rows {
        r.text(label, w / 2.0 - 14.0 * k, y, 2.4 * k, DIM, Align::Right, true);
        r.text(&value, w / 2.0 + 14.0 * k, y, 2.4 * k, WHITE, Align::Left, true);
        y += 34.0 * k;
    }
    let pulse = 0.75 + 0.25 * (g.clock as f32 * 3.0).sin();
    button(r, "SPACE OR CLICK TO FLY AGAIN", w / 2.0, y + 24.0 * k, 2.4 * k, k, pulse);
}

fn draw_readouts(r: &mut Renderer, g: &Game, w: f32, h: f32, k: f32) {
    let (m, lab, val) = (20.0 * k, 1.6 * k, 4.0 * k);
    // score + combo (left)
    r.text("SCORE", m, m, lab, DIM, Align::Left, true);
    r.text(&with_commas(g.score as i64), m, m + 16.0 * k, val, WHITE, Align::Left, true);
    if g.combo > 1 {
        r.text(&format!("COMBO *{}", g.combo), m, m + 52.0 * k, 2.0 * k, GOLD, Align::Left, true);
    }
    // time (centre)
    let low = g.time_left < 5.0;
    let tv = 6.5 * k * if low { 1.0 + 0.08 * (g.clock as f32 * 14.0).sin() } else { 1.0 };
    r.text("TIME", w / 2.0, m, lab, DIM, Align::Center, true);
    let time = format!("{:.1}", g.time_left.max(0.0));
    r.text(&time, w / 2.0, m + 16.0 * k, tv, if low { RED } else { WHITE }, Align::Center, true);
    // speed + altitude (right)
    r.text("SPEED", w - m, m, lab, DIM, Align::Right, true);
    r.text(&format!("{} KM/H", (g.speed * 3.6) as i64), w - m, m + 16.0 * k, val, WHITE, Align::Right, true);
    r.text(&format!("ALT {} M", g.pos.y as i64), w - m, m + 52.0 * k, lab, DIM, Align::Right, true);
    // energy bar
    let bw = (260.0 * k).min(w * 0.5);
    let (bh, bx) = (8.0 * k, w / 2.0 - bw / 2.0);
    let by = h - m - bh;
    r.rect(bx, by, bw, bh, WHITE.alpha(0.18));
    let e = g.energy as f32 * bw;
    r.tri_grad(bx, by, CYAN, bx + e, by, MINT, bx + e, by + bh, MINT);
    r.tri_grad(bx, by, CYAN, bx + e, by + bh, MINT, bx, by + bh, CYAN);
}

/// xorshift for the decorative speed streaks.
fn streak_rand(state: &mut u32) -> f32 {
    *state ^= *state << 13;
    *state ^= *state >> 17;
    *state ^= *state << 5;
    (*state >> 8) as f32 / (1u32 << 24) as f32
}

pub fn draw(r: &mut Renderer, g: &Game, pad: &PadState, width: i32, height: i32, gamepad: bool) {
    let (w, h) = (width as f32, height as f32);
    let k = h / 720.0;
    r.begin_2d(width, height);

    match g.mode {
        Mode::Playing | Mode::Crashing => {
            if g.boosting {
                let mut st = (g.clock * 1000.0) as u32 | 1;
                for _ in 0..26 {
                    let a = streak_rand(&mut st) * std::f32::consts::TAU;
                    let r0 = w.min(h) * (0.35 + streak_rand(&mut st) * 0.4);
                    let len = (40.0 + streak_rand(&mut st) * 90.0) * k;
                    let (c, s) = (a.cos(), a.sin());
                    r.line(
                        w / 2.0 + c * r0,
                        h / 2.0 + s * r0,
                        w / 2.0 + c * (r0 + len),
                        h / 2.0 + s * (r0 + len),
                        1.5 * k,
                        WHITE.alpha(0.35),
                    );
                }
            }
            if g.mode == Mode::Playing {
                draw_ring_pointer(r, g, w, h, k);
            }
            if g.mode == Mode::Playing || g.crash_t < 0.15 {
                draw_glider(r, g, w, h);
            }
            draw_readouts(r, g, w, h, k);

            if g.warning && (g.clock * 16.0).sin() > 0.0 {
                r.text("PULL UP", w / 2.0, h * 0.34, 3.2 * k, RED, Align::Center, true);
            }
            if g.toast_t > 0.0 {
                let a = (g.toast_t as f32 / 0.3).min(1.0);
                let sc = 4.2 * k * (1.0 + 0.15 * ((g.toast_t as f32 - 0.9).max(0.0) / 0.2));
                r.text(&g.toast_text, w / 2.0, h * 0.22, sc, GOLD.alpha(a), Align::Center, true);
            }
            if pad.active {
                r.circle(pad.ox, pad.oy, pad.radius, 2.0 * k, WHITE.alpha(0.45));
                let dx = (pad.x - pad.ox).clamp(-pad.radius, pad.radius);
                let dy = (pad.y - pad.oy).clamp(-pad.radius, pad.radius);
                r.disc(pad.ox + dx, pad.oy + dy, 22.0 * k, WHITE.alpha(0.55));
            }
            if g.paused {
                shade(r, w, h, 0.4);
                r.text("PAUSED", w / 2.0, h * 0.42, 7.0 * k, WHITE, Align::Center, true);
                r.text("PRESS P OR CLICK TO CONTINUE", w / 2.0, h * 0.42 + 70.0 * k, 2.0 * k, DIM, Align::Center, true);
            }
        }
        Mode::Title => draw_title(r, g, w, h, k, gamepad),
        Mode::Over => draw_over(r, g, w, h, k),
    }

    let sound = if g.audio.enabled() { "SOUND ON (M)" } else { "SOUND OFF (M)" };
    r.text(sound, w - 14.0 * k, h - 24.0 * k, 1.4 * k, WHITE.alpha(0.55), Align::Right, true);
    r.end_2d();
}

#[cfg(test)]
mod tests {
    #[test]
    fn commas() {
        assert_eq!(super::with_commas(0), "0");
        assert_eq!(super::with_commas(999), "999");
        assert_eq!(super::with_commas(1000), "1,000");
        assert_eq!(super::with_commas(1234567), "1,234,567");
    }
}
