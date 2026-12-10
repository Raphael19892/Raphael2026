#!/usr/bin/env python3
"""End-to-end verification of the ThermoLink chain.

Every stage is checked against tools/model.py, the single reference model:

  SPICE netlist      -> build/frontend.csv      node voltages vs. the analytic divider
  AVR firmware (sim) -> build/sim_log.csv       ADC code, temperature, alarm, fan PWM
  Verilog (iverilog) -> build/hdl_log.txt       decoded packets and FPGA fan duty
  Rust decoder       -> JSON lines              decoded packets
  CRC-8 in 7 languages against spec/crc_vectors.txt

Run from the thermolink/ directory after `make` has produced build/. Exits 1
if any check fails.
"""
from __future__ import annotations

import csv
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import model as m  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.path.join(ROOT, "build")
results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str) -> None:
    results.append((name, ok, detail))


def run(cmd: list[str], cwd: str = ROOT) -> tuple[int, str]:
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr


def vectors() -> list[tuple[bytes, int]]:
    out = []
    with open(os.path.join(ROOT, "spec", "crc_vectors.txt")) as f:
        for line in f:
            if line.startswith("#") or not line.strip():
                continue
            parts = [int(x, 16) for x in line.split()]
            n, crc, data = parts[0], parts[1], bytes(parts[2:])
            assert len(data) == n
            out.append((data, crc))
    return out


# ----------------------------------------------------------------- analog front end
def check_spice() -> None:
    worst = 0.0
    with open(os.path.join(B, "frontend.csv")) as f:
        rows = list(csv.DictReader(f))
    for r in rows:
        worst = max(worst, abs(float(r["v_adc"]) - float(r["v_adc_model"])))
    check("SPICE divider vs model", worst < 200e-6 and len(rows) == 34,
          f"{len(rows)} points, worst {worst * 1e6:.1f} uV")


# ----------------------------------------------------------------- firmware in simavr
def fault(raw: int) -> bool:
    return raw < m.FAULT_LOW or raw > m.FAULT_HIGH


def check_firmware(table: list[int]) -> None:
    with open(os.path.join(B, "sim_log.csv")) as f:
        rows = list(csv.DictReader(f))
    code_err = temp_err = alarm_err = fan_err = crc_err = 0
    alarm = False
    for r in rows:
        mv, raw, t = int(r["adc_mv"]), int(r["raw"]), int(r["temp_centi"])
        flags, pb5, ocr = int(r["flags"]), int(r["pb5"]), int(r["ocr0a"])
        code = m.adc_code(mv / 1000)
        if abs(raw - code * m.OVERSAMPLE) > m.OVERSAMPLE:  # +-1 LSB
            code_err += 1
        if t != m.fw_temp(raw, table):
            temp_err += 1
        f_fault = fault(raw)
        if f_fault:
            alarm = False
        elif t >= m.ALARM_ON:
            alarm = True
        elif t < m.ALARM_OFF:
            alarm = False
        exp_flags = (m.FLAG_ALARM if alarm else 0) | (m.FLAG_FAULT if f_fault else 0)
        if flags != exp_flags or pb5 != int(alarm):
            alarm_err += 1
        if ocr != (255 if f_fault else m.fan_duty(t)):
            fan_err += 1
        pkt = m.encode(int(r["seq"]), t, raw, flags)
        if pkt[7] != int(r["crc"]):
            crc_err += 1
    n = len(rows)
    check("AVR ADC code (+-1 LSB)", code_err == 0, f"{n - code_err}/{n} steps")
    check("AVR temperature = model", temp_err == 0, f"{n - temp_err}/{n} bit-exact")
    check("AVR alarm + LED hysteresis", alarm_err == 0, f"{n - alarm_err}/{n}")
    check("AVR fan PWM (OCR0A)", fan_err == 0, f"{n - fan_err}/{n}")
    check("AVR packet CRC (asm)", crc_err == 0, f"{n - crc_err}/{n}")


# ----------------------------------------------------------------- FPGA receiver
def fpga_duty(t: int, flags: int) -> int:
    if flags & m.FLAG_FAULT or t >= m.FAN_FULL:
        return 255
    if t <= m.FAN_START:
        return 0
    return min(255, (t - m.FAN_START) >> 4)


def check_hdl(ref: list[dict]) -> None:
    with open(os.path.join(B, "hdl_log.txt")) as f:
        log = f.read()
    pkts = [tuple(map(int, x)) for x in re.findall(r"^PKT (\d+) (-?\d+) (\d+) (\d+) (\d+)", log, re.M)]
    summary = re.search(r"SUMMARY good=(\d+) bad=(\d+)", log)
    good, bad = (int(summary[1]), int(summary[2])) if summary else (-1, -1)
    # The testbench flips one bit (+CORRUPT), so exactly one packet must be
    # rejected; every accepted one must equal the reference decode.
    by_seq = {}
    for p in ref:
        by_seq.setdefault(p["seq"], []).append(p)
    mismatch = duty_err = 0
    for seq, t, raw, flags, duty in pkts:
        if not any(p["temp_centi"] == t and p["raw"] == raw and p["flags"] == flags
                   for p in by_seq.get(seq, [])):
            mismatch += 1
        if duty != fpga_duty(t, flags):
            duty_err += 1
    check("Verilog packets = reference", mismatch == 0 and good == len(pkts),
          f"{len(pkts)} accepted, {mismatch} mismatched")
    check("Verilog rejects corrupted frame", bad == 1 and good == len(ref) - 1,
          f"good={good} bad={bad} of {len(ref)} sent")
    check("Verilog fan duty", duty_err == 0, f"{len(pkts) - duty_err}/{len(pkts)}")
    synth = os.path.join(B, "synth_ice40.txt")
    if os.path.exists(synth):
        cells = re.findall(r"Number of cells:\s+(\d+)", open(synth).read())
        check("Yosys iCE40 synthesis", bool(cells), f"{cells[-1]} cells" if cells else "no stats")


# ----------------------------------------------------------------- Rust decoder
def check_rust(ref: list[dict]) -> None:
    code, out = run(["cargo", "run", "--release", "-q", "--", os.path.join(B, "uart.bin"),
                     "--format", "json"], cwd=os.path.join(ROOT, "host"))
    got = [json.loads(line) for line in out.splitlines() if line.startswith("{")]
    same = len(got) == len(ref) and all(
        g["seq"] == r["seq"] and g["temp_centi"] == r["temp_centi"] and g["raw"] == r["raw"]
        and g["flags"] == r["flags"] for g, r in zip(got, ref))
    check("Rust decoder = Python decoder", code == 0 and same, f"{len(got)}/{len(ref)} packets")


# ----------------------------------------------------------------- CRC conformance
def crc_conformance(vecs: list[tuple[bytes, int]]) -> None:
    n = len(vecs)
    rows: list[tuple[str, int | None, str]] = []

    rows.append(("Python   tools/model.py", sum(m.crc8(d) == c for d, c in vecs), ""))

    path = os.path.join(B, "crc_avr.bin")
    if os.path.exists(path):
        got = open(path, "rb").read()
        rows.append(("AVR asm  firmware/crc8.S", sum(len(got) > i and got[i] == c
                                                     for i, (_, c) in enumerate(vecs)), "simavr"))
    else:
        rows.append(("AVR asm  firmware/crc8.S", None, "build/crc_avr.bin missing"))

    code, out = run(["vvp", "-n", os.path.join(B, "tb_crc8")])
    mt = re.search(r"CRC_VERILOG pass=(\d+) fail=(\d+)", out)
    rows.append(("Verilog  hdl/crc8.v", int(mt[1]) if mt else None, "iverilog"))

    js = ("const {crc8}=require('./dashboard/crc8.js');const fs=require('fs');let p=0;"
          "for(const l of fs.readFileSync('spec/crc_vectors.txt','utf8').split('\\n')){"
          "if(!l.trim()||l[0]==='#')continue;const v=l.trim().split(/\\s+/).map(x=>parseInt(x,16));"
          "if(crc8(v.slice(2))===v[1])p++;}console.log(p);")
    code, out = run(["node", "-e", js])
    rows.append(("JS       dashboard/crc8.js", int(out.strip()) if code == 0 else None, "node"))

    code, out = run(["cargo", "test", "-q", "crc_matches_shared_vectors"], cwd=os.path.join(ROOT, "host"))
    rows.append(("Rust     host/src/lib.rs", n if code == 0 else None, "cargo test"))

    code, out = run(["go", "test", "-run", "TestCRCSharedVectors", "./..."], cwd=os.path.join(ROOT, "server"))
    rows.append(("Go       server/protocol.go", n if code == 0 else None, "go test"))

    # C reference (host gcc), compiled from the same algorithm the firmware header documents.
    csrc = os.path.join(B, "crc_ref.c")
    with open(csrc, "w") as f:
        f.write(C_REF)
    code, out = run(["gcc", "-O2", "-o", os.path.join(B, "crc_ref"), csrc])
    if code == 0:
        code, out = run([os.path.join(B, "crc_ref"), os.path.join(ROOT, "spec", "crc_vectors.txt")])
    rows.append(("C        (host reference)", int(out.strip()) if code == 0 else None, "gcc"))

    print(f"\nCRC-8/SMBUS conformance, {n} shared vectors (spec/crc_vectors.txt)")
    for name, passed, how in rows:
        ok = passed == n
        print(f"  {'PASS' if ok else 'FAIL'}  {name:28s} {passed if passed is not None else '-':>3}/{n}  {how}")
        check(f"CRC {name.split()[0]}", ok, f"{passed}/{n}")


C_REF = r"""
#include <stdio.h>
#include <stdint.h>
static uint8_t crc8(const uint8_t *d, unsigned n) {
    uint8_t c = 0;
    while (n--) { c ^= *d++; for (int i = 0; i < 8; i++) c = (c & 0x80) ? (uint8_t)((c << 1) ^ 0x07) : (uint8_t)(c << 1); }
    return c;
}
int main(int argc, char **argv) {
    FILE *f = fopen(argv[1], "r"); char line[1024]; int pass = 0;
    if (!f) return 1;
    while (fgets(line, sizeof line, f)) {
        if (line[0] == '#' || line[0] == '\n') continue;
        unsigned v[300]; int k = 0, off = 0, used;
        while (k < 300 && sscanf(line + off, "%x%n", &v[k], &used) == 1) { off += used; k++; }
        uint8_t d[300]; for (int i = 2; i < k; i++) d[i - 2] = (uint8_t)v[i];
        if (k >= 2 && crc8(d, v[0]) == v[1]) pass++;
    }
    printf("%d\n", pass);
    return 0;
}
"""


def main() -> int:
    table = m.build_table()
    with open(os.path.join(B, "uart.bin"), "rb") as f:
        ref, bad = m.decode_stream(f.read())
    check("Python decode of UART capture", bad == 0 and len(ref) > 0, f"{len(ref)} packets, {bad} CRC errors")
    check_spice()
    check_firmware(table)
    check_hdl(ref)
    check_rust(ref)
    crc_conformance(vectors())

    print("\nThermoLink end-to-end verification")
    for name, ok, detail in results:
        print(f"  {'PASS' if ok else 'FAIL'}  {name:34s} {detail}")
    failed = sum(not ok for _, ok, _ in results)
    print(f"\n{len(results) - failed}/{len(results)} checks passed" + ("" if not failed else f", {failed} FAILED"))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
