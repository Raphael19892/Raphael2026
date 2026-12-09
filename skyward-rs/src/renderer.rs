//! Draws the world into an off-screen framebuffer at an adaptive fraction of
//! the window resolution, scales it up to the window, then offers a batched
//! 2D layer (coloured triangles + a bitmap font) for the HUD.

use crate::font;
use crate::game::{Game, FOV, RING_COUNT};
use crate::terrain;
use gl::types::{GLint, GLsizei, GLsizeiptr, GLuint};
use std::ffi::CString;

const WORLD_VERT: &str = include_str!("shaders/world.vert");
const WORLD_FRAG: &str = include_str!("shaders/world.frag");
const HUD_VERT: &str = include_str!("shaders/hud.vert");
const HUD_FRAG: &str = include_str!("shaders/hud.frag");

#[derive(Clone, Copy, Debug)]
pub struct Color {
    pub r: f32,
    pub g: f32,
    pub b: f32,
    pub a: f32,
}

impl Color {
    pub const fn rgba(r: f32, g: f32, b: f32, a: f32) -> Self {
        Color { r, g, b, a }
    }
    pub const fn alpha(self, a: f32) -> Self {
        Color { a, ..self }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Align {
    Left,
    Center,
    Right,
}

// ---------------------------------------------------------------- sky palette

type Col3 = [f32; 3];

fn smooth(a: f32, b: f32, x: f32) -> f32 {
    let t = ((x - a) / (b - a)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

fn mix3(a: Col3, b: Col3, t: f32) -> Col3 {
    [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/// Sky colours keyed on the sun's height: (sunY, top, horizon, sun colour).
const SKY_KEYS: [(f32, Col3, Col3, Col3); 5] = [
    (-0.30, [0.004, 0.007, 0.02], [0.012, 0.02, 0.045], [0.0, 0.0, 0.0]),
    (-0.06, [0.03, 0.05, 0.14], [0.25, 0.15, 0.17], [0.3, 0.08, 0.04]),
    (0.04, [0.10, 0.17, 0.38], [0.95, 0.48, 0.22], [1.7, 0.65, 0.25]),
    (0.25, [0.13, 0.30, 0.72], [0.62, 0.70, 0.85], [2.2, 1.8, 1.3]),
    (0.70, [0.12, 0.33, 0.85], [0.58, 0.74, 0.96], [2.4, 2.2, 1.9]),
];

fn sky_at(sy: f32) -> (Col3, Col3, Col3) {
    if sy <= SKY_KEYS[0].0 {
        let k = SKY_KEYS[0];
        return (k.1, k.2, k.3);
    }
    for w in SKY_KEYS.windows(2) {
        let (a, b) = (w[0], w[1]);
        if sy <= b.0 {
            let t = smooth(a.0, b.0, sy);
            return (mix3(a.1, b.1, t), mix3(a.2, b.2, t), mix3(a.3, b.3, t));
        }
    }
    let k = SKY_KEYS[SKY_KEYS.len() - 1];
    (k.1, k.2, k.3)
}

// ---------------------------------------------------------------- GL helpers

fn compile(kind: gl::types::GLenum, src: &str) -> Result<GLuint, String> {
    let c = CString::new(src).map_err(|e| e.to_string())?;
    // SAFETY: valid GL context is current; pointers outlive the calls.
    unsafe {
        let s = gl::CreateShader(kind);
        gl::ShaderSource(s, 1, &c.as_ptr(), std::ptr::null());
        gl::CompileShader(s);
        let mut ok = 0;
        gl::GetShaderiv(s, gl::COMPILE_STATUS, &mut ok);
        if ok == 0 {
            let mut log = vec![0u8; 4096];
            let mut len = 0;
            gl::GetShaderInfoLog(s, log.len() as GLsizei, &mut len, log.as_mut_ptr().cast());
            log.truncate(len.max(0) as usize);
            return Err(format!("shader compile failed:\n{}", String::from_utf8_lossy(&log)));
        }
        Ok(s)
    }
}

fn program(vs: &str, fs: &str) -> Result<GLuint, String> {
    let (v, f) = (compile(gl::VERTEX_SHADER, vs)?, compile(gl::FRAGMENT_SHADER, fs)?);
    // SAFETY: as above.
    unsafe {
        let p = gl::CreateProgram();
        gl::AttachShader(p, v);
        gl::AttachShader(p, f);
        gl::LinkProgram(p);
        let mut ok = 0;
        gl::GetProgramiv(p, gl::LINK_STATUS, &mut ok);
        if ok == 0 {
            let mut log = vec![0u8; 4096];
            let mut len = 0;
            gl::GetProgramInfoLog(p, log.len() as GLsizei, &mut len, log.as_mut_ptr().cast());
            log.truncate(len.max(0) as usize);
            return Err(format!("program link failed:\n{}", String::from_utf8_lossy(&log)));
        }
        gl::DeleteShader(v);
        gl::DeleteShader(f);
        Ok(p)
    }
}

fn uniform(p: GLuint, name: &str) -> GLint {
    let c = CString::new(name).expect("uniform name");
    // SAFETY: valid program, NUL-terminated name.
    unsafe { gl::GetUniformLocation(p, c.as_ptr()) }
}

struct WorldUniforms {
    res: GLint,
    cam_pos: GLint,
    cam_right: GLint,
    cam_up: GLint,
    cam_fwd: GLint,
    fov: GLint,
    time: GLint,
    night: GLint,
    flash: GLint,
    sun: GLint,
    sun_col: GLint,
    light: GLint,
    light_col: GLint,
    sky_top: GLint,
    sky_hor: GLint,
    rings: GLint,
    ring_state: GLint,
}

pub struct Renderer {
    world_prog: GLuint,
    hud_prog: GLuint,
    empty_vao: GLuint,
    hud_vao: GLuint,
    hud_vbo: GLuint,
    noise_tex: GLuint,
    fbo: GLuint,
    fbo_tex: GLuint,
    fbo_size: (i32, i32),
    screen: (i32, i32),
    verts: Vec<f32>,
    u: WorldUniforms,
    u_screen: GLint,
    shake_rng: u32,
}

impl Renderer {
    pub fn new() -> Result<Self, String> {
        let world_prog = program(WORLD_VERT, WORLD_FRAG)?;
        let hud_prog = program(HUD_VERT, HUD_FRAG)?;
        let w = |n| uniform(world_prog, n);
        let u = WorldUniforms {
            res: w("uRes"),
            cam_pos: w("uCamPos"),
            cam_right: w("uCamRight"),
            cam_up: w("uCamUp"),
            cam_fwd: w("uCamFwd"),
            fov: w("uFov"),
            time: w("uTime"),
            night: w("uNight"),
            flash: w("uFlash"),
            sun: w("uSun"),
            sun_col: w("uSunCol"),
            light: w("uLight"),
            light_col: w("uLightCol"),
            sky_top: w("uSkyTop"),
            sky_hor: w("uSkyHor"),
            rings: w("uRings"),
            ring_state: w("uRingState"),
        };
        let u_noise = w("uNoise");
        let u_screen = uniform(hud_prog, "uScreen");

        let (mut empty_vao, mut hud_vao, mut hud_vbo, mut noise_tex, mut fbo, mut fbo_tex) = (0, 0, 0, 0, 0, 0);
        // SAFETY: valid GL context; all pointers are to live locals.
        unsafe {
            gl::UseProgram(world_prog);
            gl::Uniform1i(u_noise, 0);
            gl::GenVertexArrays(1, &mut empty_vao);

            // noise lattice, fetched exactly with texelFetch
            gl::GenTextures(1, &mut noise_tex);
            gl::BindTexture(gl::TEXTURE_2D, noise_tex);
            gl::PixelStorei(gl::UNPACK_ALIGNMENT, 1);
            let lat = terrain::lattice();
            gl::TexImage2D(
                gl::TEXTURE_2D,
                0,
                gl::R8 as GLint,
                terrain::SIZE as GLsizei,
                terrain::SIZE as GLsizei,
                0,
                gl::RED,
                gl::UNSIGNED_BYTE,
                lat.as_ptr().cast(),
            );
            gl::TexParameteri(gl::TEXTURE_2D, gl::TEXTURE_MIN_FILTER, gl::NEAREST as GLint);
            gl::TexParameteri(gl::TEXTURE_2D, gl::TEXTURE_MAG_FILTER, gl::NEAREST as GLint);

            gl::GenFramebuffers(1, &mut fbo);
            gl::GenTextures(1, &mut fbo_tex);

            gl::GenVertexArrays(1, &mut hud_vao);
            gl::GenBuffers(1, &mut hud_vbo);
            gl::BindVertexArray(hud_vao);
            gl::BindBuffer(gl::ARRAY_BUFFER, hud_vbo);
            let stride = (6 * std::mem::size_of::<f32>()) as GLsizei;
            gl::EnableVertexAttribArray(0);
            gl::VertexAttribPointer(0, 2, gl::FLOAT, gl::FALSE, stride, std::ptr::null());
            gl::EnableVertexAttribArray(1);
            gl::VertexAttribPointer(1, 4, gl::FLOAT, gl::FALSE, stride, (2 * std::mem::size_of::<f32>()) as *const _);
        }

        Ok(Renderer {
            world_prog,
            hud_prog,
            empty_vao,
            hud_vao,
            hud_vbo,
            noise_tex,
            fbo,
            fbo_tex,
            fbo_size: (0, 0),
            screen: (0, 0),
            verts: Vec::with_capacity(1 << 16),
            u,
            u_screen,
            shake_rng: 7,
        })
    }

    fn ensure_target(&mut self, w: i32, h: i32) -> Result<(), String> {
        if self.fbo_size == (w, h) {
            return Ok(());
        }
        self.fbo_size = (w, h);
        // SAFETY: valid GL context.
        unsafe {
            gl::BindTexture(gl::TEXTURE_2D, self.fbo_tex);
            gl::TexImage2D(
                gl::TEXTURE_2D,
                0,
                gl::RGBA8 as GLint,
                w,
                h,
                0,
                gl::RGBA,
                gl::UNSIGNED_BYTE,
                std::ptr::null(),
            );
            gl::TexParameteri(gl::TEXTURE_2D, gl::TEXTURE_MIN_FILTER, gl::LINEAR as GLint);
            gl::TexParameteri(gl::TEXTURE_2D, gl::TEXTURE_MAG_FILTER, gl::LINEAR as GLint);
            gl::BindFramebuffer(gl::FRAMEBUFFER, self.fbo);
            gl::FramebufferTexture2D(gl::FRAMEBUFFER, gl::COLOR_ATTACHMENT0, gl::TEXTURE_2D, self.fbo_tex, 0);
            if gl::CheckFramebufferStatus(gl::FRAMEBUFFER) != gl::FRAMEBUFFER_COMPLETE {
                return Err("framebuffer incomplete".into());
            }
        }
        Ok(())
    }

    fn jitter(&mut self) -> f32 {
        self.shake_rng = self.shake_rng.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        (self.shake_rng >> 8) as f32 / (1u32 << 24) as f32 - 0.5
    }

    pub fn render_world(&mut self, g: &Game, width: i32, height: i32, scale: f32) -> Result<(), String> {
        let w = ((width as f32 * scale) as i32).max(64);
        let h = ((height as f32 * scale) as i32).max(36);
        self.ensure_target(w, h)?;

        // sun, moon and the sky palette for this time of day
        let a = ((g.tod - 0.25) * std::f64::consts::TAU) as f32;
        let mut sun = [a.cos() * 0.8, a.sin() * 0.85, 0.45];
        let len = (sun[0] * sun[0] + sun[1] * sun[1] + sun[2] * sun[2]).sqrt();
        sun.iter_mut().for_each(|v| *v /= len);
        let (top, hor, sun_col) = sky_at(sun[1]);
        let night = smooth(0.02, -0.2, sun[1]);
        let (light, light_col) = if sun[1] > 0.0 {
            let d = smooth(-0.04, 0.12, sun[1]);
            (sun, [sun_col[0] * d, sun_col[1] * d, sun_col[2] * d])
        } else {
            let m = smooth(0.0, -0.12, sun[1]); // moonlight
            ([-sun[0], -sun[1], -sun[2]], [0.16 * m, 0.2 * m, 0.32 * m])
        };

        let sh = g.shake as f32 * 2.5;
        let cam = [
            g.pos.x as f32 + self.jitter() * sh,
            g.pos.y as f32 + self.jitter() * sh,
            g.pos.z as f32 + self.jitter() * sh,
        ];
        let v3 = |v: crate::game::Vec3| [v.x as f32, v.y as f32, v.z as f32];
        let (r, u, f) = (v3(g.right), v3(g.up), v3(g.fwd));

        let mut rings = [0f32; RING_COUNT * 4];
        let mut states = [0f32; RING_COUNT];
        for (i, ring) in g.rings.iter().take(RING_COUNT).enumerate() {
            rings[i * 4..i * 4 + 4].copy_from_slice(&[ring.x as f32, ring.y as f32, ring.z as f32, ring.yaw as f32]);
            states[i] = if i == 0 { 2.0 } else { 1.0 };
        }

        let u_ = &self.u;
        // SAFETY: valid GL context; arrays live for the duration of each call.
        unsafe {
            gl::BindFramebuffer(gl::FRAMEBUFFER, self.fbo);
            gl::Viewport(0, 0, w, h);
            gl::Disable(gl::BLEND);
            gl::UseProgram(self.world_prog);
            gl::Uniform2f(u_.res, w as f32, h as f32);
            gl::Uniform3fv(u_.cam_pos, 1, cam.as_ptr());
            gl::Uniform3fv(u_.cam_right, 1, r.as_ptr());
            gl::Uniform3fv(u_.cam_up, 1, u.as_ptr());
            gl::Uniform3fv(u_.cam_fwd, 1, f.as_ptr());
            gl::Uniform1f(u_.fov, FOV as f32);
            gl::Uniform1f(u_.time, g.clock as f32);
            gl::Uniform1f(u_.night, night);
            gl::Uniform1f(u_.flash, g.flash as f32);
            gl::Uniform3fv(u_.sun, 1, sun.as_ptr());
            gl::Uniform3fv(u_.sun_col, 1, sun_col.as_ptr());
            gl::Uniform3fv(u_.light, 1, light.as_ptr());
            gl::Uniform3fv(u_.light_col, 1, light_col.as_ptr());
            gl::Uniform3fv(u_.sky_top, 1, top.as_ptr());
            gl::Uniform3fv(u_.sky_hor, 1, hor.as_ptr());
            gl::Uniform4fv(u_.rings, RING_COUNT as GLsizei, rings.as_ptr());
            gl::Uniform1fv(u_.ring_state, RING_COUNT as GLsizei, states.as_ptr());
            gl::ActiveTexture(gl::TEXTURE0);
            gl::BindTexture(gl::TEXTURE_2D, self.noise_tex);
            gl::BindVertexArray(self.empty_vao);
            gl::DrawArrays(gl::TRIANGLES, 0, 3);

            // upscale to the window
            gl::BindFramebuffer(gl::READ_FRAMEBUFFER, self.fbo);
            gl::BindFramebuffer(gl::DRAW_FRAMEBUFFER, 0);
            gl::BlitFramebuffer(0, 0, w, h, 0, 0, width, height, gl::COLOR_BUFFER_BIT, gl::LINEAR);
            gl::BindFramebuffer(gl::FRAMEBUFFER, 0);
        }
        Ok(())
    }

    // ------------------------------------------------------------ 2D layer
    // Coordinates are drawable pixels, origin top-left.

    pub fn begin_2d(&mut self, width: i32, height: i32) {
        self.screen = (width, height);
        self.verts.clear();
    }

    #[allow(clippy::too_many_arguments)]
    pub fn tri_grad(&mut self, x0: f32, y0: f32, c0: Color, x1: f32, y1: f32, c1: Color, x2: f32, y2: f32, c2: Color) {
        self.verts.extend_from_slice(&[
            x0, y0, c0.r, c0.g, c0.b, c0.a, x1, y1, c1.r, c1.g, c1.b, c1.a, x2, y2, c2.r, c2.g, c2.b, c2.a,
        ]);
    }

    #[allow(clippy::too_many_arguments)]
    pub fn tri(&mut self, x0: f32, y0: f32, x1: f32, y1: f32, x2: f32, y2: f32, c: Color) {
        self.tri_grad(x0, y0, c, x1, y1, c, x2, y2, c);
    }

    pub fn rect(&mut self, x: f32, y: f32, w: f32, h: f32, c: Color) {
        self.tri(x, y, x + w, y, x + w, y + h, c);
        self.tri(x, y, x + w, y + h, x, y + h, c);
    }

    pub fn line(&mut self, x0: f32, y0: f32, x1: f32, y1: f32, width: f32, c: Color) {
        let (dx, dy) = (x1 - x0, y1 - y0);
        let len = dx.hypot(dy);
        if len < 1e-4 {
            return;
        }
        let (nx, ny) = (-dy / len * width * 0.5, dx / len * width * 0.5);
        self.tri(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, c);
        self.tri(x0 + nx, y0 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny, c);
    }

    fn fan(&mut self, x: f32, y: f32, r: f32, inner: Color, outer: Color) {
        const N: usize = 32;
        for i in 0..N {
            let a0 = i as f32 / N as f32 * std::f32::consts::TAU;
            let a1 = (i + 1) as f32 / N as f32 * std::f32::consts::TAU;
            self.tri_grad(x, y, inner, x + a0.cos() * r, y + a0.sin() * r, outer, x + a1.cos() * r, y + a1.sin() * r, outer);
        }
    }

    pub fn disc(&mut self, x: f32, y: f32, r: f32, c: Color) {
        self.fan(x, y, r, c, c);
    }

    /// A radial glow that fades to transparent.
    pub fn glow(&mut self, x: f32, y: f32, r: f32, inner: Color) {
        self.fan(x, y, r, inner, inner.alpha(0.0));
    }

    pub fn circle(&mut self, x: f32, y: f32, r: f32, width: f32, c: Color) {
        const N: usize = 48;
        for i in 0..N {
            let a0 = i as f32 / N as f32 * std::f32::consts::TAU;
            let a1 = (i + 1) as f32 / N as f32 * std::f32::consts::TAU;
            self.line(x + a0.cos() * r, y + a0.sin() * r, x + a1.cos() * r, y + a1.sin() * r, width, c);
        }
    }

    pub fn text_width(s: &str, px: f32) -> f32 {
        let n = s.chars().count();
        if n == 0 {
            0.0
        } else {
            (n as f32 * 6.0 - 1.0) * px
        }
    }

    fn glyphs(&mut self, s: &str, mut x: f32, y: f32, px: f32, c: Color) {
        for ch in s.chars() {
            if let Some(rows) = font::glyph(ch) {
                for (ry, row) in rows.iter().enumerate() {
                    for rx in 0..5 {
                        if row & (0x10 >> rx) != 0 {
                            self.rect(x + rx as f32 * px, y + ry as f32 * px, px, px, c);
                        }
                    }
                }
            }
            x += 6.0 * px;
        }
    }

    /// `px` is the size of one font pixel. Returns the text width.
    #[allow(clippy::too_many_arguments)]
    pub fn text(&mut self, s: &str, x: f32, y: f32, px: f32, c: Color, align: Align, shadow: bool) -> f32 {
        let w = Self::text_width(s, px);
        let x = match align {
            Align::Left => x,
            Align::Center => x - w / 2.0,
            Align::Right => x - w,
        };
        if shadow {
            let o = (px * 0.5).max(1.0);
            self.glyphs(s, x + o, y + o, px, Color::rgba(0.0, 0.0, 0.0, 0.45 * c.a));
        }
        self.glyphs(s, x, y, px, c);
        w
    }

    pub fn end_2d(&mut self) {
        let (w, h) = self.screen;
        // SAFETY: valid GL context; the vertex buffer outlives the upload.
        unsafe {
            gl::Viewport(0, 0, w, h);
            if self.verts.is_empty() {
                return;
            }
            gl::Enable(gl::BLEND);
            gl::BlendFunc(gl::SRC_ALPHA, gl::ONE_MINUS_SRC_ALPHA);
            gl::UseProgram(self.hud_prog);
            gl::Uniform2f(self.u_screen, w as f32, h as f32);
            gl::BindVertexArray(self.hud_vao);
            gl::BindBuffer(gl::ARRAY_BUFFER, self.hud_vbo);
            gl::BufferData(
                gl::ARRAY_BUFFER,
                (self.verts.len() * std::mem::size_of::<f32>()) as GLsizeiptr,
                self.verts.as_ptr().cast(),
                gl::STREAM_DRAW,
            );
            gl::DrawArrays(gl::TRIANGLES, 0, (self.verts.len() / 6) as GLsizei);
        }
    }
}
