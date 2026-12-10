# Raphael2026

Browser games, native ports, and an electronics project.

| Game | File | Description |
|------|------|-------------|
| **Block Jumper** | [`index.html`](index.html) | A classic 2D platformer |
| **Skyward** | [`skyward/index.html`](skyward/index.html) | A 3D flight game over an endless world generated procedurally |
| **Skyward (C++)** | [`skyward-cpp/`](skyward-cpp/) | A native version in C++17 + SDL2 + OpenGL |
| **Skyward (Rust)** | [`skyward-rs/`](skyward-rs/) | A native version in Rust + SDL2 + OpenGL |
| **Design Calc** | [`design-calc/index.html`](design-calc/index.html) | Electronics design calculators: buck/boost, RC/RLC filters, LED, transistor switch, E-series dividers, IPC-2221 traces and vias. Exports to Circuit Lab |
| **Circuit Lab** | [`circuit-lab/web/index.html`](circuit-lab/web/index.html) | A live circuit simulator: draw circuits, watch current flow, measure on a scope. Rust engine in WebAssembly |
| **PCB Lens** | [`pcb-lens/index.html`](pcb-lens/index.html) | Photograph a circuit board: Claude identifies every part, looks for faults, traces a connection between two points and draws a block diagram; BOM as CSV (runs inside Claude) |
| **ThermoLink** | [`thermolink/`](thermolink/) | A smart temperature sensor from analog circuit to dashboard, in 9 languages (SPICE, Python, C, AVR asm, Verilog, Rust, Go, JS, Make) |

## Skyward

The whole world is drawn by a single ray-marching shader (WebGL):
erosion-style mountains, water with reflections and shore foam, clouds, soft shadows, and a full day/night cycle with stars and a moon.
The terrain is generated from one noise table shared by the shader and the JavaScript, so ground collisions match exactly what you see.

- **Goal:** fly through the gold rings. Each ring adds time; consecutive rings build a combo.
- **Controls:** `WASD` / arrows or drag to steer · `Space` boost · `P` pause · `M` sound · `I` invert pitch
- **Mobile:** drag anywhere to steer, plus a boost button.
- The sound is generated live (Web Audio): wind that follows your speed, ring chimes, a crash, and a pull-up warning.
- Rendering resolution adapts automatically to the device's performance.
