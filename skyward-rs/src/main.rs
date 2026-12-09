//! SKYWARD — Rust edition.
//!
//! An endless flight game over a procedurally generated world, rendered by a
//! single ray-marching fragment shader. SDL2 for the window, input and audio;
//! OpenGL 3.3 for drawing.

mod audio;
mod font;
mod game;
mod hud;
mod renderer;
mod terrain;

use audio::Audio;
use game::{Controls, Game, Mode};
use hud::PadState;
use renderer::Renderer;
use sdl2::controller::{Axis, Button, GameController};
use sdl2::event::{Event, WindowEvent};
use sdl2::keyboard::{Keycode, Mod, Scancode};
use sdl2::mouse::MouseButton;
use sdl2::video::{FullscreenType, GLProfile, SwapInterval};
use std::path::PathBuf;
use std::time::Instant;

struct Options {
    tod: Option<f64>,
    play: bool,
    autoplay: bool,
    frames: u32,
    shot: Option<String>,
    scale: Option<f32>,
    size: (u32, u32),
    fullscreen: bool,
}

const USAGE: &str = "skyward [options]
  --fullscreen         start in fullscreen
  --size WxH           window size (default 1280x720)
  --scale S            fixed render scale 0.25..1 (default: adaptive)
  --tod T              start at time of day T (0.25 sunrise, 0.5 noon, 0.75 sunset)
  --play               skip the title screen
  --autoplay           let the autopilot fly (demo / testing)
  --frames N           run N frames at a fixed 60 Hz step, then quit
  --shot FILE.bmp      save the last frame to FILE.bmp";

fn parse_args() -> Result<Options, String> {
    let mut o = Options {
        tod: None,
        play: false,
        autoplay: false,
        frames: 0,
        shot: None,
        scale: None,
        size: (1280, 720),
        fullscreen: false,
    };
    let mut args = std::env::args().skip(1);
    while let Some(a) = args.next() {
        let mut value = |name: &str| args.next().ok_or(format!("{name} needs a value"));
        match a.as_str() {
            "--fullscreen" => o.fullscreen = true,
            "--size" => {
                let v = value("--size")?;
                let (w, h) = v.split_once('x').ok_or("--size expects WxH")?;
                o.size = (w.parse().map_err(|_| "bad width")?, h.parse().map_err(|_| "bad height")?);
            }
            "--scale" => o.scale = Some(value("--scale")?.parse().map_err(|_| "bad --scale")?),
            "--tod" => o.tod = Some(value("--tod")?.parse().map_err(|_| "bad --tod")?),
            "--play" => o.play = true,
            "--autoplay" => {
                o.autoplay = true;
                o.play = true;
            }
            "--frames" => o.frames = value("--frames")?.parse().map_err(|_| "bad --frames")?,
            "--shot" => o.shot = Some(value("--shot")?),
            "-h" | "--help" => {
                println!("{USAGE}");
                std::process::exit(0);
            }
            other => return Err(format!("unknown option {other}\n{USAGE}")),
        }
    }
    Ok(o)
}

fn save_screenshot(path: &str, w: u32, h: u32) -> Result<(), String> {
    let row = w as usize * 3;
    let mut px = vec![0u8; row * h as usize];
    // SAFETY: the buffer holds exactly w*h RGB pixels with byte alignment.
    unsafe {
        gl::PixelStorei(gl::PACK_ALIGNMENT, 1);
        gl::ReadPixels(0, 0, w as i32, h as i32, gl::RGB, gl::UNSIGNED_BYTE, px.as_mut_ptr().cast());
    }
    // OpenGL rows start at the bottom
    let mut flipped: Vec<u8> = px.chunks_exact(row).rev().flatten().copied().collect();
    let surface = sdl2::surface::Surface::from_data(&mut flipped, w, h, row as u32, sdl2::pixels::PixelFormatEnum::RGB24)?;
    surface.save_bmp(path)
}

fn axis(pad: &GameController, a: Axis) -> f64 {
    let v = f64::from(pad.axis(a)) / 32767.0;
    const DEAD: f64 = 0.15;
    if v.abs() < DEAD {
        0.0
    } else {
        ((v - DEAD.copysign(v)) / (1.0 - DEAD)).clamp(-1.0, 1.0)
    }
}

fn main() {
    if let Err(e) = run() {
        eprintln!("skyward: {e}");
        std::process::exit(1);
    }
}

fn run() -> Result<(), String> {
    let opt = parse_args()?;

    let sdl = sdl2::init()?;
    let video = sdl.video()?;
    let audio_sub = sdl.audio().ok();
    let controllers = sdl.game_controller().ok();

    let attr = video.gl_attr();
    attr.set_context_profile(GLProfile::Core);
    attr.set_context_version(3, 3);
    attr.set_double_buffer(true);
    attr.set_depth_size(0);
    #[cfg(target_os = "macos")]
    attr.set_context_flags().forward_compatible().set();

    let mut builder = video.window("Skyward", opt.size.0, opt.size.1);
    builder.opengl().resizable().allow_highdpi().position_centered();
    if opt.fullscreen {
        builder.fullscreen_desktop();
    }
    let mut window = builder.build().map_err(|e| e.to_string())?;
    let _ctx = window.gl_create_context()?;
    gl::load_with(|s| video.gl_get_proc_address(s) as *const _);
    if video.gl_set_swap_interval(SwapInterval::LateSwapTearing).is_err() {
        let _ = video.gl_set_swap_interval(SwapInterval::VSync);
    }

    let mut renderer = Renderer::new()?;
    let best_path = sdl2::filesystem::pref_path("Raphael2026", "Skyward")
        .map(|p| PathBuf::from(p).join("best.txt"))
        .unwrap_or_else(|_| PathBuf::from("skyward_best.txt"));

    let mut game = Game::new(Audio::new(audio_sub.as_ref()), best_path);
    if let Some(t) = opt.tod {
        game.tod = t;
    }
    game.autoplay = opt.autoplay;
    if opt.play {
        game.start();
    }

    let mut events = sdl.event_pump()?;
    let mut pad: Option<GameController> = None;
    let mut pad_state = PadState::default();
    let mut boost_mouse = false;
    let mut scale = opt.scale.unwrap_or(0.75);
    let (mut perf_acc, mut perf_frames, mut frame) = (0.0f64, 0u32, 0u32);
    let mut last = Instant::now();

    'main: loop {
        // ------------------------------------------------------------ events
        let pixel_ratio = {
            let (ww, _) = window.size();
            let (dw, _) = window.drawable_size();
            if ww > 0 {
                dw as f32 / ww as f32
            } else {
                1.0
            }
        };
        for e in events.poll_iter() {
            match e {
                Event::Quit { .. } => break 'main,
                Event::KeyDown { keycode: Some(k), keymod, repeat: false, .. } => {
                    let alt = keymod.intersects(Mod::LALTMOD | Mod::RALTMOD);
                    if k == Keycode::P || k == Keycode::Escape {
                        game.toggle_pause();
                    } else if k == Keycode::M {
                        let on = !game.audio.enabled();
                        game.audio.set_enabled(on);
                    } else if k == Keycode::I {
                        game.invert = !game.invert;
                        game.toast(if game.invert { "PITCH INVERTED" } else { "PITCH NORMAL" });
                    } else if k == Keycode::F11 || (k == Keycode::Return && alt) {
                        let fs = window.fullscreen_state() != FullscreenType::Off;
                        window.set_fullscreen(if fs { FullscreenType::Off } else { FullscreenType::Desktop })?;
                    } else if (k == Keycode::Space || k == Keycode::Return) && matches!(game.mode, Mode::Title | Mode::Over)
                    {
                        game.start();
                    }
                }
                Event::MouseButtonDown { mouse_btn, x, y, .. } => match mouse_btn {
                    MouseButton::Right => boost_mouse = true,
                    MouseButton::Left if game.paused => game.toggle_pause(),
                    MouseButton::Left if game.mode == Mode::Playing => {
                        pad_state.active = true;
                        pad_state.ox = x as f32 * pixel_ratio;
                        pad_state.oy = y as f32 * pixel_ratio;
                        pad_state.x = pad_state.ox;
                        pad_state.y = pad_state.oy;
                    }
                    _ => {}
                },
                Event::MouseButtonUp { mouse_btn, .. } => match mouse_btn {
                    MouseButton::Right => boost_mouse = false,
                    MouseButton::Left => {
                        if !pad_state.active && matches!(game.mode, Mode::Title | Mode::Over) {
                            game.start();
                        }
                        pad_state.active = false;
                    }
                    _ => {}
                },
                Event::MouseMotion { x, y, .. } if pad_state.active => {
                    pad_state.x = x as f32 * pixel_ratio;
                    pad_state.y = y as f32 * pixel_ratio;
                }
                Event::ControllerDeviceAdded { which, .. } if pad.is_none() => {
                    pad = controllers.as_ref().and_then(|c| c.open(which).ok());
                }
                Event::ControllerDeviceRemoved { which, .. } => {
                    if pad.as_ref().is_some_and(|p| p.instance_id() == which) {
                        pad = None;
                    }
                }
                Event::ControllerButtonDown { button, .. } => match button {
                    Button::Start => game.toggle_pause(),
                    Button::A if game.paused => game.toggle_pause(),
                    Button::A if matches!(game.mode, Mode::Title | Mode::Over) => game.start(),
                    _ => {}
                },
                Event::Window { win_event: WindowEvent::FocusLost, .. }
                    if game.mode == Mode::Playing && !game.paused && opt.frames == 0 => {
                        game.toggle_pause();
                    }
                _ => {}
            }
        }

        // ------------------------------------------------------------ timing
        let now = Instant::now();
        let mut dt = now.duration_since(last).as_secs_f64().min(0.05);
        last = now;
        if opt.frames > 0 {
            dt = 1.0 / 60.0;
        }

        // ------------------------------------------------------------ input
        let (dw, dh) = window.drawable_size();
        pad_state.radius = 70.0 * dh as f32 / 720.0;

        let ks = events.keyboard_state();
        let key = |s: Scancode| ks.is_scancode_pressed(s);
        let mut c = Controls::default();
        if key(Scancode::A) || key(Scancode::Left) {
            c.steer_x -= 1.0;
        }
        if key(Scancode::D) || key(Scancode::Right) {
            c.steer_x += 1.0;
        }
        if key(Scancode::W) || key(Scancode::Up) {
            c.steer_y += 1.0;
        }
        if key(Scancode::S) || key(Scancode::Down) {
            c.steer_y -= 1.0;
        }
        c.boost = key(Scancode::Space) || key(Scancode::LShift) || key(Scancode::RShift) || boost_mouse;
        if pad_state.active {
            c.steer_x += f64::from(((pad_state.x - pad_state.ox) / pad_state.radius).clamp(-1.0, 1.0));
            c.steer_y += f64::from((-(pad_state.y - pad_state.oy) / pad_state.radius).clamp(-1.0, 1.0));
        }
        if let Some(p) = &pad {
            c.steer_x += axis(p, Axis::LeftX);
            c.steer_y -= axis(p, Axis::LeftY);
            c.boost |= axis(p, Axis::TriggerRight) > 0.3 || p.button(Button::A) || p.button(Button::RightShoulder);
        }

        game.update(dt, &c);

        // ------------------------------------------------------------ adaptive resolution
        if opt.scale.is_none() && opt.frames == 0 {
            perf_acc += dt;
            perf_frames += 1;
            if perf_acc > 1.2 {
                let avg = perf_acc / f64::from(perf_frames);
                if avg > 1.0 / 45.0 {
                    scale -= 0.08;
                } else if avg < 1.0 / 58.0 {
                    scale += 0.05;
                }
                scale = scale.clamp(0.3, 1.0);
                perf_acc = 0.0;
                perf_frames = 0;
            }
        }

        // ------------------------------------------------------------ draw
        renderer.render_world(&game, dw as i32, dh as i32, scale)?;
        hud::draw(&mut renderer, &game, &pad_state, dw as i32, dh as i32, pad.is_some());

        frame += 1;
        if opt.frames > 0 && frame >= opt.frames {
            if let Some(path) = &opt.shot {
                save_screenshot(path, dw, dh).map_err(|e| format!("screenshot failed: {e}"))?;
            }
            println!(
                "mode={:?} rings={} combo={} score={} time={:.1} alt={:.0} speed={:.0}",
                game.mode, game.rings_passed, game.combo, game.score as i64, game.time_left, game.pos.y, game.speed
            );
            break;
        }
        window.gl_swap_window();
    }
    Ok(())
}
