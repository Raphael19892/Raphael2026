# Active filter designer

A browser tool that designs unity-gain Sallen-Key active filters and checks them against real component tolerances. Open `index.html` in any browser; there is nothing to install.

## What it does

- Low-pass and high-pass, Butterworth, Bessel and Chebyshev (0.5 to 3 dB ripple), orders 2, 4, 6 and 8.
- Computes the prototype poles: closed forms for Butterworth and Chebyshev, and numerical roots of the reverse Bessel polynomial (Durand-Kerner) for Bessel, normalised to −3 dB at the corner.
- Splits the poles into second-order stages, ordered by increasing Q.
- Picks capacitors from E6 or E12 so the resistors land near 10 kΩ, then snaps the resistors to E24 or E96.
- Recomputes every curve from the snapped values: Bode magnitude and phase, a passband close-up and the step response (bilinear-transform biquads).
- Runs 300 Monte Carlo builds with random resistor and capacitor tolerances, and reports the corner-frequency spread.
- Estimates the op-amp GBW each stage needs (100 × Q × f₀).
- Exports a bill of materials (CSV) and a SPICE netlist with an ideal op-amp model, so you can check the design in LTspice or ngspice.

## Design equations

Low-pass stage: `ω₀² = 1/(R1·R2·C1·C2)`, `1/(ω₀·Q) = C2·(R1 + R2)`, which needs `C1 ≥ 4·Q²·C2`.

High-pass stage with equal capacitors C: `Rf = 1/(2·ω₀·Q·C)`, `Rg = 2·Q/(ω₀·C)`.
