#!/usr/bin/env python3
"""Draw a program's output the way the tower shows it.

  preview.py floor 5 [text-file]   -> prints the path of a PNG: whole floor, then a close look
  preview.py room 12 [text-file]   -> wallpaper in two colour schemes behind a figure-sized gap
Reads languages/out/... unless a text file is given.
"""
import json, pathlib, sys, random
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent / "languages"
OUTDIR = pathlib.Path("/tmp/claude-0/s/432748465220/scratchpad/preview"); OUTDIR.mkdir(parents=True, exist_ok=True)
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def tiles(d, lines, pal, x0, y0, s, cols, rnd, grout):
    for y, l in enumerate(lines):
        for x in range(*cols):
            c = rgb(pal[int(l[x])]); j = rnd.uniform(-7, 7) if s > 6 else 0
            c = tuple(int(max(0, min(255, v + j))) for v in c)
            px, py = x0 + (x - cols[0]) * s, y0 + y * s
            g = 1 if s > 6 else 0
            d.rectangle([px, py, px + s - 1 - g, py + s - 1 - g], fill=c)

def floor(n, path=None):
    f = next(f for f in json.load(open(ROOT / "floors/floors.json"))["floors"] if f["hour"] == n)
    lines = open(path or ROOT / f"out/floors/{n:02d}.txt").read().split()
    pal, rnd = f["palette"], random.Random(1)
    W = 1920
    im = Image.new("RGB", (W, 4 * 62 + 24 * 24 + 60), (32, 36, 60)); d = ImageDraw.Draw(im)
    def windows(x0, y0, s, cols, opened=()):
        for a in range(cols[0] // 16, cols[1] // 16):
            wx, wy = x0 + (a * 16 + 3 - cols[0]) * s, y0 + 5 * s
            if a in opened:
                d.rectangle([wx, wy, wx + 10 * s - 1, wy + 15 * s - 1], fill=(255, 214, 140))
                for sx in (wx - 5 * s + 2, wx + 10 * s): d.rectangle([sx, wy, sx + 5 * s - 3, wy + 15 * s - 1], fill=rgb(f["shutter"]))
            else:
                d.rectangle([wx, wy, wx + 10 * s - 1, wy + 15 * s - 1], fill=rgb(f["shutter"]))
                if s > 6:
                    for k in range(0, 15 * s, max(3, s // 2)): d.line([wx, wy + k, wx + 10 * s - 1, wy + k], fill=rgb(f["trim"]))
                    d.line([wx + 5 * s, wy, wx + 5 * s, wy + 15 * s], fill=rgb(f["trim"]), width=2)
    for i in range(2):                                    # the whole floor, two rows of 480 tiles at 4 px
        c = (i * 480, i * 480 + 480); y0 = 8 + i * 104
        tiles(d, lines, pal, 0, y0, 4, c, rnd, None); windows(0, y0, 4, c, (37,))
    c = (512, 592); y0 = 224                               # five apartments close up at 24 px
    tiles(d, lines, pal, 0, y0, 24, c, rnd, None); windows(0, y0, 24, c, (34,))
    p = OUTDIR / f"floor{n:02d}.png"; im.save(p); print(p)

def room(n, path=None):
    lines = open(path or ROOT / f"out/rooms/{n:02d}.txt").read().split()
    schemes = [["#efe3c8", "#c98f6a", "#8fae9a", "#c4473d"], ["#33506b", "#5f86a0", "#27405a", "#f0c36a"], ["#e6c9c4", "#b9707c", "#f7e9e0", "#5b4a78"]]
    s, reps = 9, 3
    im = Image.new("RGB", (24 * s * reps * 3 + 40, 24 * s * reps), (20, 20, 30)); d = ImageDraw.Draw(im)
    for k, pal in enumerate(schemes):
        for ry in range(reps):
            for rx in range(reps):
                for y in range(24):
                    for x in range(24):
                        px, py = k * (24 * s * reps + 20) + (rx * 24 + x) * s, (ry * 24 + y) * s
                        d.rectangle([px, py, px + s - 1, py + s - 1], fill=rgb(pal[int(lines[y][x])]))
    p = OUTDIR / f"room{n:02d}.png"; im.save(p); print(p)

{"floor": floor, "room": room}[sys.argv[1]](int(sys.argv[2]), *(sys.argv[3:4]))
