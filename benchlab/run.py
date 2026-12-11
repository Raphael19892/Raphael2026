#!/usr/bin/env python3
"""Build, run, verify and time every matrix-multiply implementation.

Usage: python3 benchlab/run.py [--sizes 128 256 512] [--repeats 3]
Writes benchlab/results.json, which the dashboard reads.
"""
import argparse
import datetime
import json
import math
import os
import pathlib
import platform
import shutil
import subprocess

import numpy as np

from registry import IMPL_DIR, IMPLS, build  # noqa: F401  (IMPL_DIR re-exported)

HERE = pathlib.Path(__file__).resolve().parent
TIMEOUT_S = 600


def reference_checksum(n):
    idx = np.arange(n * n, dtype=np.int64).reshape(n, n)
    return float((((idx % 7) / 7.0) @ ((idx % 5) / 5.0)).sum())


def parse_output(text):
    lines = text.strip().splitlines()
    if len(lines) != 1:
        raise ValueError(f"expected 1 line of output, got {len(lines)}")
    parts = lines[0].split()
    if len(parts) != 2:
        raise ValueError(f"expected '<seconds> <checksum>', got {lines[0]!r}")
    secs, chk = float(parts[0]), float(parts[1])
    if not (math.isfinite(secs) and math.isfinite(chk)) or secs < 0:
        raise ValueError(f"non-finite or negative value in output: {lines[0]!r}")
    return secs, chk


def gflops(n, seconds):
    return 2 * n**3 / seconds / 1e9


def is_correct(got, ref):
    return abs(got - ref) <= 1e-9 * max(1.0, abs(ref))


def _row(impl, n, status, note="", seconds=None):
    return {"name": impl["name"], "lang": impl["lang"], "n": n, "seconds": seconds,
            "gflops": gflops(n, seconds) if status == "ok" and seconds else None,
            "status": status, "note": note}


def _tail(text, limit=300):
    text = (text or "").strip()
    return text[-limit:]


def run_impl(impl, sizes, repeats, build_dir):
    """Return one result row per size for this implementation."""
    if not shutil.which(impl["tool"]):
        return [_row(impl, n, "skipped", f"{impl['tool']} not installed") for n in sizes]
    try:
        cmd = build(impl, build_dir)
    except subprocess.CalledProcessError as e:
        return [_row(impl, n, "error", "build failed: " + _tail(e.stderr)) for n in sizes]
    except OSError as e:
        return [_row(impl, n, "error", f"build failed: {e}") for n in sizes]
    rows = []
    for n in sizes:
        if impl["max_n"] and n > impl["max_n"]:
            rows.append(_row(impl, n, "skipped", f"too slow above N={impl['max_n']}"))
            continue
        ref, best, row = reference_checksum(n), None, None
        for _ in range(repeats):
            try:
                p = subprocess.run(cmd + [str(n)], capture_output=True, text=True, timeout=TIMEOUT_S)
            except subprocess.TimeoutExpired:
                row = _row(impl, n, "error", f"timed out after {TIMEOUT_S}s")
                break
            except OSError as e:
                row = _row(impl, n, "error", f"could not run: {e}")
                break
            if p.returncode != 0:
                row = _row(impl, n, "error", f"exit code {p.returncode}: " + _tail(p.stderr))
                break
            try:
                secs, chk = parse_output(p.stdout)
            except ValueError as e:
                row = _row(impl, n, "error", str(e))
                break
            if not is_correct(chk, ref):
                row = _row(impl, n, "wrong", f"checksum {chk!r}, expected {ref!r}", secs)
                break
            best = secs if best is None else min(best, secs)
        rows.append(row or _row(impl, n, "ok", f"best of {repeats}", best))
    return rows


def machine_info():
    return {"platform": platform.platform(), "processor": platform.processor() or platform.machine(),
            "cpus": os.cpu_count(), "python": platform.python_version(),
            "date": datetime.datetime.now().isoformat(timespec="seconds")}


def main(sizes=(128, 256, 512), repeats=3, out=HERE / "results.json", build_dir=HERE / "build"):
    results = []
    for impl in IMPLS:
        print(f"running {impl['name']} ...", flush=True)
        results.extend(run_impl(impl, list(sizes), repeats, build_dir))
    data = {"machine": machine_info(), "results": results}
    pathlib.Path(out).write_text(json.dumps(data, indent=2, allow_nan=False) + "\n")
    print(f"\n{'implementation':<14} {'N':>5} {'status':<8} {'seconds':>10} {'GFLOPS':>8}")
    for r in results:
        s = f"{r['seconds']:.4f}" if r["seconds"] is not None else "-"
        g = f"{r['gflops']:.2f}" if r["gflops"] is not None else "-"
        print(f"{r['name']:<14} {r['n']:>5} {r['status']:<8} {s:>10} {g:>8}  {r['note']}")
    print(f"\nwrote {out}")
    return data


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--sizes", type=int, nargs="+", default=[128, 256, 512])
    ap.add_argument("--repeats", type=int, default=3)
    a = ap.parse_args()
    if any(n <= 0 for n in a.sizes) or a.repeats <= 0:
        ap.error("sizes and repeats must be positive")
    main(sizes=a.sizes, repeats=a.repeats)
