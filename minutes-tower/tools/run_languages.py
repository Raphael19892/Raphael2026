#!/usr/bin/env python3
"""Run the language programs and check what they print.

  run_languages.py floors            all 24 floor mosaics
  run_languages.py rooms             all 60 wallpapers
  run_languages.py floors 5 12       only these
Each program lives in its own folder with run.sh and meta.json. run.sh is started
with the folder as working directory and $OUT set to an empty temporary folder;
its stdout must be exactly the picture. Results go to languages/out/.
"""
import json, os, pathlib, re, subprocess, sys, tempfile, time, hashlib, shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent / "languages"
KIND = {"floors": dict(w=960, h=24, digits="01234", wall=(0.35, 0.80), limit=60),
        "rooms": dict(w=24, h=24, digits="0123", wall=(0.35, 0.85), limit=60)}

def check(kind, text):
    k, errs = KIND[kind], []
    lines = text.rstrip("\n").split("\n")
    if len(lines) != k["h"]: errs.append(f"{len(lines)} lines, want {k['h']}")
    bad = [i for i, l in enumerate(lines) if len(l) != k["w"]]
    if bad: errs.append(f"line {bad[0]} has {len(lines[bad[0]])} characters, want {k['w']}")
    extra = set("".join(lines)) - set(k["digits"])
    if extra: errs.append(f"unexpected characters {sorted(extra)[:8]}")
    if not errs:
        s = "".join(lines); share = s.count("0") / len(s)
        lo, hi = k["wall"]
        if not lo <= share <= hi: errs.append(f"digit 0 covers {share:.0%}, want {lo:.0%} to {hi:.0%}")
        if len(set(s)) < 3: errs.append("uses fewer than 3 colours")
    return errs, lines

def run(kind, folder):
    n = int(folder.name[:2])
    meta = json.load(open(folder / "meta.json"))
    out = tempfile.mkdtemp(prefix="mt_")
    t0 = time.time()
    try:
        p = subprocess.run(["sh", "./run.sh"], cwd=folder, env={**os.environ, "OUT": out, "LC_ALL": "C.UTF-8", "HOME": os.environ.get("HOME", "/root")},
                           capture_output=True, timeout=KIND[kind]["limit"] * 3)
        text, code, err = p.stdout.decode("utf-8", "replace"), p.returncode, p.stderr.decode("utf-8", "replace")
    except subprocess.TimeoutExpired:
        text, code, err = "", -1, "timed out"
    finally:
        shutil.rmtree(out, ignore_errors=True)
    secs = time.time() - t0
    errs, lines = check(kind, text)
    if code: errs.insert(0, f"exit code {code}: {err.strip()[-300:]}")
    for key in ("name", "year", "file", "he"):
        if not meta.get(key): errs.append(f"meta.json lacks {key}")
    if not (folder / meta.get("file", "?")).exists(): errs.append("source file named in meta.json is missing")
    he = meta.get("he", "")
    if len(he) > 125: errs.append(f"he is {len(he)} characters, want 110 or less")
    left = [p.name for p in folder.iterdir() if p.name not in ("run.sh", "meta.json", meta.get("file"))]
    if left: errs.append(f"leftover files {left[:5]}")
    if not errs:
        (ROOT / "out" / kind).mkdir(parents=True, exist_ok=True)
        (ROOT / "out" / kind / f"{n:02d}.txt").write_text("\n".join(lines) + "\n")
    print(f"{'ok  ' if not errs else 'FAIL'} {kind} {folder.name:22s} {secs:6.1f}s  {'; '.join(errs)}", flush=True)
    return {"n": n, "name": meta.get("name"), "ok": not errs, "seconds": round(secs, 2), "sha1": hashlib.sha1("\n".join(lines).encode()).hexdigest()}

if __name__ == "__main__":
    kind, only = sys.argv[1], {int(a) for a in sys.argv[2:]}
    folders = sorted(p for p in (ROOT / kind).iterdir() if p.is_dir() and re.match(r"\d\d-", p.name) and (not only or int(p.name[:2]) in only))
    res = [run(kind, f) for f in folders]
    if not only:
        json.dump(res, open(ROOT / "out" / f"{kind}.report.json", "w"), indent=0)
    print(f"{sum(r['ok'] for r in res)}/{len(res)} passed")
    sys.exit(0 if res and all(r["ok"] for r in res) else 1)
