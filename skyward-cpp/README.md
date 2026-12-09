# Skyward — C++ edition

A native version of [Skyward](../skyward/index.html): an endless flight game over a procedurally generated world.
It uses the same world shader, the same flight model and the same noise table and seed. You fly over exactly the same world as in the web version.

**Technologies:** C++17, SDL2 (window, input, audio), and OpenGL 3.3. No other libraries.

## Build

```bash
# Ubuntu / Debian
sudo apt install build-essential cmake libsdl2-dev
# macOS:   brew install cmake sdl2
# Windows: vcpkg install sdl2  (then point CMake at the vcpkg toolchain)

cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j
./build/skyward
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
`--autoplay --frames N --shot` lets the game run without a player (autopilot, fixed step), save a screenshot and print the state. That is useful for testing.

## Structure

| File | Role |
|---|---|
| `src/main.cpp` | Window, input, main loop, adaptive resolution |
| `src/game.*` | Flight model, rings, scoring, game states |
| `src/terrain.*` | Noise table and height function (bit-for-bit identical to the shader and to the JS) |
| `src/renderer.*` | World rendering to an off-screen framebuffer + 2D drawing layer |
| `src/shaders.hpp` | GLSL shaders (generated from the web version's shader) |
| `src/hud.*`, `src/font.hpp` | HUD, glider, screens, 5×7 pixel font |
| `src/audio.*` | Real-time synthesiser: wind, chimes, crash |
