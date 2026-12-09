# Skyward — Rust edition

A native Rust version of [Skyward](../skyward/index.html): an endless flight game over a procedurally generated world.
It uses the same world shader, the same flight model and the same noise table and seed as the [web](../skyward/) and [C++](../skyward-cpp/) editions. All three fly over exactly the same world. A unit test checks this against the reference values from the other editions.

**Dependencies:** `sdl2` (window, input, audio) and `gl` (OpenGL 3.3 bindings). The SDL2 library must be installed on the system.

## Build and run

```bash
# Ubuntu / Debian:  sudo apt install libsdl2-dev
# macOS:            brew install sdl2
cargo run --release
cargo test --release      # terrain parity, rings, end of game
```

## Controls

| Action | Keyboard | Mouse | Gamepad |
|---|---|---|---|
| Steer | WASD / arrows | Left-button drag | Left stick |
| Boost | Space / Shift | Right button | A / RT / RB |
| Start | Space / Enter | Click | A |
| Pause | P / Esc | — | Start |

`M` sound · `I` invert pitch · `F11` fullscreen

## Command-line options

```
--fullscreen  --size WxH  --scale S  --tod T  --play  --autoplay  --frames N  --shot FILE.bmp
```

## Structure

| File | Role |
|---|---|
| `src/main.rs` | Window, input, main loop, adaptive resolution |
| `src/game.rs` | Flight model, rings, scoring, game states (+ tests) |
| `src/terrain.rs` | Noise table and height function (+ parity test) |
| `src/renderer.rs` | World rendering to an off-screen framebuffer + 2D drawing layer |
| `src/hud.rs`, `src/font.rs` | HUD, glider, screens, 5×7 pixel font |
| `src/audio.rs` | Real-time synthesiser on an SDL audio callback |
| `src/shaders/*` | GLSL shaders, loaded with `include_str!` |
