# Circuit Lab

A live electronic circuit simulator in the browser, in Hebrew. Draw a circuit,
watch the current flow and wires change colour with voltage, and measure it on
a built-in oscilloscope. The simulation engine is written in Rust and runs in
the page as WebAssembly (about 40 KB, no dependencies).

Open `web/index.html` directly, or serve the `web/` folder.

## Parts

Resistor, capacitor, inductor, DC source, sine and square wave sources,
current source, diode, LED (red, yellow, green, blue), switch, NPN and PNP
transistors, ground and voltage probes.

## Ready circuits

Astable multivibrator (two blinking LEDs), voltage divider, RC charging, RC
low-pass filter, RLC resonance, half-wave rectifier with filter capacitor, LED
with a resistor, transistor switch, common-emitter amplifier. Each one comes
with a short explanation of what to look for.

## Engine (`engine/`)

Modified nodal analysis, solved every time step:

- **Capacitors and inductors:** trapezoidal companion models.
- **Junction capacitances:** backward Euler, which is L-stable, so stiff
  nanosecond time constants don't ring from step to step.
- **Diodes, LEDs and bipolar transistors:** Newton-Raphson with SPICE-style
  junction limiting (`pnjlim`). Transistors use the Ebers-Moll transport model,
  with junction capacitances.
- **Failed steps:** if Newton doesn't converge, the step is halved, down to
  about 6 ns. At the edge of a regenerative circuit such as a multivibrator,
  the switching takes about C/gm (picoseconds). One tiny step is accepted
  across that fold, and the next step converges on the new branch.
- **Wires:** points joined by wires are merged into one node, so the matrix
  stays small. The wire currents shown in the animation are recovered
  afterwards from Kirchhoff's current law over each wire tree.

The page talks to the engine through a plain C ABI:
`input_buffer`, `build`, `set_param`, `run`, `volts_ptr`, `currents_ptr` and `sim_time`.

Tests (`cargo test`) check the engine against known results:

- an RC charging curve and LC/RLC resonance frequency against the analytic solutions;
- diode operating points against KCL;
- the red LED's forward drop;
- NPN gain and saturation, and that a PNP mirrors an NPN;
- the peak of a half-wave rectifier;
- current sources and switches;
- detection of parallel voltage sources;
- the stamped Jacobian against finite differences, for NPN, PNP and diodes.

`engine/examples/replay.rs` replays a netlist dump for debugging.

## Build

```sh
rustup target add wasm32-unknown-unknown
./build.sh        # runs the tests, builds the wasm, embeds it in web/engine.js
```

`web/engine.js` is committed, so the page works without building.
