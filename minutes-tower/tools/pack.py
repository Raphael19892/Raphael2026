#!/usr/bin/env python3
"""Gather everything the languages, writers and illustrators made into the files the page loads.

  site/data/mosaic.png   the whole outside wall, unrolled: 960 x 576 tiles, floor 0 at the top
  site/data/tower.json   floors, wallpapers and their Hebrew captions
  site/data/code.json    the source of all 84 programs (loaded only when someone asks to see it)
  site/data/stories.json the 1,440 residents
  site/data/props.json   the drawings (written by check_props.py --pack)
--draft fills gaps with placeholders so the page can be tested before all parts exist.
"""
import json, pathlib, sys, subprocess, math
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
LANG, DATA = ROOT / "languages", ROOT / "site/data"
draft = "--draft" in sys.argv
missing = []
floors = json.load(open(LANG / "floors/floors.json"))["floors"]
rooms = json.load(open(LANG / "rooms/rooms.json"))["rooms"]

def folder(kind, n):
    hits = sorted((LANG / kind).glob(f"{n:02d}-*"))
    return hits[0] if hits else None

def grid(kind, n, w, h, fake):
    p = LANG / f"out/{kind}/{n:02d}.txt"
    if p.exists():
        g = p.read_text().split()
        assert len(g) == h and all(len(l) == w for l in g), p
        return g
    missing.append(f"{kind} {n}")
    return ["".join(fake(x, y) for x in range(w)) for y in range(h)]

code, img = {"floors": [], "rooms": []}, Image.new("P", (960, 576))
img.putpalette([int(c[i:i + 2], 16) for f in floors for c in f["palette"] for i in (1, 3, 5)])
px = img.load()
out_f, out_r = [], []
for f in floors:
    n = f["hour"]
    g = grid("floors", n, 960, 24, lambda x, y: str((1 if (x + y) % 16 < 4 else 2 if (x - y) % 24 < 3 else 0)))
    for y, l in enumerate(g):
        for x, ch in enumerate(l): px[x, n * 24 + y] = n * 5 + int(ch)
    d = folder("floors", n); meta = json.load(open(d / "meta.json")) if d and (d / "meta.json").exists() else {}
    out_f.append({k: f[k] for k in ("name", "year", "palette", "shutter", "trim")} | {"he": meta.get("he", "")})
    code["floors"].append({"file": meta.get("file", ""), "src": (d / meta["file"]).read_text() if meta.get("file") and (d / meta["file"]).exists() else ""})
for r in rooms:
    n = r["minute"]
    g = grid("rooms", n, 24, 24, lambda x, y: "1" if (x % 12 - 6) ** 2 + (y % 12 - 6) ** 2 < 6 else "0")
    d = folder("rooms", n); meta = json.load(open(d / "meta.json")) if d and (d / "meta.json").exists() else {}
    out_r.append({"name": r["name"], "year": r["year"], "he": meta.get("he", ""), "px": "".join(g)})
    code["rooms"].append({"file": meta.get("file", ""), "src": (d / meta["file"]).read_text() if meta.get("file") and (d / meta["file"]).exists() else ""})
DATA.mkdir(exist_ok=True)
img.save(DATA / "mosaic.png", optimize=True)
json.dump({"floors": out_f, "rooms": out_r}, open(DATA / "tower.json", "w"), ensure_ascii=False, separators=(",", ":"))
json.dump(code, open(DATA / "code.json", "w"), ensure_ascii=False, separators=(",", ":"))
for p in sorted(DATA.iterdir()): print(f"{p.name:14s} {p.stat().st_size:8d}")
if missing: print("missing:", ", ".join(missing))
sys.exit(1 if missing and not draft else 0)
