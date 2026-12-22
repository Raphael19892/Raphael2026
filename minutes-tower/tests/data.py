#!/usr/bin/env python3
"""Checks everything the page loads: 1,440 residents whose halves point at each other, 84 programs, 163 objects."""
import json, pathlib, re, struct, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent; D = ROOT / "site/data"; bad = []
def check(ok, what):
    if not ok: bad.append(what)
hours = [json.load(open(D / f"hours/{h:02d}.json")) for h in range(24)]; tower = json.load(open(D / "tower.json")); props = json.load(open(D / "props.json"))["props"]; code = json.load(open(D / "code.json"))
check(all(len(h) == 60 for h in hours), "every floor has sixty apartments"); people = [r for h in hours for r in h]; check(len(people) == 1440 and all(people), "no apartment is empty")
hhmm = lambda m: f"{m // 60:02d}:{m % 60:02d}"; mirror = {h * 61 for h in range(24)}
for m, r in enumerate(people):
    if not r: continue
    text, g, age, mood, wear, prop, pair = r; at = hhmm(m)
    check(people[pair] and people[pair][6] == m and pair != m, f"{at}: the other half does not point back"); check(g in ("m", "f") and age in ("child", "adult", "old"), f"{at}: who is this, {g} {age}")
    check(prop in props or prop in ("", None, "none"), f"{at}: unknown object {prop}"); check(12 <= len(text) <= 150, f"{at}: {len(text)} characters"); check(not re.search(r"[{}<>\u2013\u2014]|\s\s|^\s|\s$", text), f"{at}: stray characters"); check(m in mirror or not re.search(r"[A-Za-z]{3}", text), f"{at}: Latin words outside the language apartments")
    check((m in mirror) == (pair in mirror), f"{at}: a language is paired with a person")
check(len({r[0] for r in people}) == 1440, "two residents say the same sentence")
F, R = tower["floors"], tower["rooms"]; check(len(F) == 24 and len(R) == 60, "24 floors and 60 wallpapers"); check(len({x["name"] for x in F + R}) == 84, "84 different languages"); check([f["year"] for f in F] == sorted(f["year"] for f in F), "floors go from the oldest language to the youngest")
for f in F: check(len(f["palette"]) == 5 and all(re.fullmatch(r"#[0-9a-fA-F]{6}", c) for c in f["palette"]) and f["he"], f"{f['name']}: palette or sentence")
for r in R: check(re.fullmatch(r"[0-3]{576}", r["px"]) and r["he"], f"{r['name']}: wallpaper or sentence")
for kind, folder in (("floors", F), ("rooms", R)):
    check(len(code[kind]) == len(folder) and all(c and c["src"].strip() for c in code[kind]), f"source code of all {kind}")
    for meta, c in zip(folder, code[kind]):
        hit = [p for p in (ROOT / "languages" / kind).glob(f"*/{c['file']}") if p.read_text(errors="replace").strip() == c["src"].strip()]; check(hit, f"{meta['name']}: the page shows a different program from the one that ran")
w, h = struct.unpack(">II", (D / "mosaic.png").read_bytes()[16:24]); check((w, h) == (960, 576), f"the mosaic is {w} by {h}")
used = {r[5] for r in people if r[5]}; print(f"{len(people)} residents, {len(used)} of {len(props)} objects in use, {len({r[0] for r in people})} different sentences, {len(F) + len(R)} languages"); print("\n".join(bad[:30]) or "all good"); sys.exit(bool(bad))
