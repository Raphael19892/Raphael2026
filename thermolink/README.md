# ThermoLink

A smart temperature sensor, designed end to end and verified across nine
languages: from the analog circuit, through firmware and an FPGA, to a live
dashboard. Every stage is checked against one reference model, and
`make` rebuilds and verifies the whole chain in about 8 seconds.

```
 NTC 10k ─► RC filter ─► ATmega328P ADC ─► UART 38400 + CRC-8 ─┬─► FPGA (iCE40): CRC check, alarm LED, fan PWM
 (SPICE)     (SPICE)      (C + AVR asm)       (spec/PROTOCOL.md) ├─► Rust CLI decoder
                                                                └─► Go server ─SSE─► web dashboard (JS)
```

| Language | Where | What it does |
|----------|-------|--------------|
| SPICE | `spice/frontend.cir` | Divider + anti-alias filter, swept −40…125 °C, plus AC response |
| Python | `tools/model.py`, `design.py`, `verify.py` | Reference model; generates the lookup table and test vectors; checks every other stage |
| C | `firmware/main.c`, `sim/harness.c` | Firmware: 16× oversampling, table interpolation, alarm, fan PWM, packets. simavr harness that runs the real `.elf` |
| AVR assembly | `firmware/crc8.S` | The CRC-8 routine the firmware calls |
| Verilog | `hdl/` | UART receiver, CRC checker, fan PWM for an iCE40; testbench and Yosys synthesis |
| Rust | `host/` | Streaming decoder library + `thermolink-decode` CLI (JSON / table, statistics) |
| Go | `server/` | Reads a serial port, a capture, or a simulator; serves history, stats and a live SSE stream |
| JavaScript / HTML / CSS | `dashboard/` | Live dashboard with an animated schematic; also runs standalone in the browser |
| Make / Bash | `Makefile` | Builds and verifies everything |

## How it is checked

Everything below runs in `make` (output of `tools/verify.py`):

```
PASS  SPICE divider vs model             34 points, worst 5.0 uV
PASS  AVR ADC code (+-1 LSB)             34/34 steps
PASS  AVR temperature = model            34/34 bit-exact
PASS  AVR alarm + LED hysteresis         34/34
PASS  AVR fan PWM (OCR0A)                34/34
PASS  Verilog packets = reference        67 accepted, 0 mismatched
PASS  Verilog rejects corrupted frame    good=67 bad=1 of 68 sent
PASS  Verilog fan duty                   67/67
PASS  Yosys iCE40 synthesis              598 cells
PASS  Rust decoder = Python decoder      68/68 packets
PASS  CRC  Python · AVR asm · Verilog · JS · Rust · Go · C   52/52 each
19/19 checks passed
```

The chain is real, not mocked:
1. ngspice solves the circuit at 34 temperatures.
2. simavr runs the compiled firmware with those voltages on ADC0 and
   records what it sends on its UART pin.
3. Those exact bytes are clocked bit by bit into the Verilog receiver, with one
   bit flipped on purpose; the FPGA must reject that frame and only that one.
4. The same capture goes through the Rust decoder and feeds the Go server and dashboard.

**Accuracy** of the firmware's table + interpolation versus the exact
β-equation, including ADC quantisation: ±0.10 °C from 10–60 °C, ±0.50 °C from
0–100 °C, ±1.44 °C over the full −40…125 °C range. The RC filter's −3 dB point
is 265 Hz in SPICE and in the model.

Firmware size: 922 bytes of flash.

## Running it

```sh
make            # build + verify everything
make test       # Rust and Go unit tests, then verification
make serve      # dashboard at http://localhost:8080, fed by the simulated firmware
make demo       # dashboard with the server's built-in sensor simulator
```

Opening `dashboard/index.html` straight from disk runs the dashboard's own
simulation: drag the heat slider, inject a bit error, or disconnect the sensor.

Tools (Debian/Ubuntu): `apt install ngspice gcc-avr avr-libc binutils-avr
simavr libsimavr-dev libelf-dev iverilog yosys`, plus Python 3, Rust, Go and Node.
Python needs only the standard library.

## On real hardware

Arduino Uno or Nano (ATmega328P, 16 MHz):

| Part | Connection |
|------|------------|
| 10 kΩ resistor | 5V → sense node |
| NTC 10 kΩ, β = 3950 | sense node → GND |
| 1 kΩ + 100 nF | sense node → 1 kΩ → A0, 100 nF from A0 to GND |
| LED + resistor | D13 (alarm, built-in LED) |
| Fan through a logic-level MOSFET | D6 (PWM) |

```sh
make flash PORT=/dev/ttyUSB0
build/thermolink-server -serial /dev/ttyUSB0      # then open http://localhost:8080
host/target/release/thermolink-decode /dev/ttyUSB0 --format table
```

For the FPGA, connect the Arduino's TX to `uart_rx_pin` of `thermolink_top`
(16 MHz clock, `CLKS_PER_BIT = 417`; 3.3 V boards need a level shifter).

## Layout

```
spec/       protocol and shared CRC vectors
spice/      analog front end
tools/      Python model, generators, verification
firmware/   AVR C + assembly (ntc_table.h is generated)
sim/        simavr harness
hdl/        Verilog + testbenches
host/       Rust decoder
server/     Go server
dashboard/  web UI (model.js is generated)
```
