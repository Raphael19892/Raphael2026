#!/usr/bin/env python3
"""Validate prop drawings, and with --pack write them as compact canvas instructions.

  check_props.py parrot cat ...     check these
  check_props.py --pack             check all 144 and write site/data/props.json
"""
import json, pathlib, re, sys
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
_ALL = json.load(open(ROOT / "props/props.json"))
META = {**_ALL["props"], **_ALL["specials"]}
PALETTE = {"ink": "#2b2a3a", "night": "#3d4a6b", "sea": "#2f7f86", "sky": "#8cc7d6", "ice": "#d6ecec", "leaf": "#6da35c", "moss": "#3c6b4a",
           "lemon": "#f6d55f", "honey": "#e5a13a", "orange": "#e37b40", "tomato": "#d3493f", "rose": "#ea9ba0", "plum": "#7d3f63", "lilac": "#a99bd0",
           "wood": "#ab7145", "cocoa": "#6b4230", "sand": "#ecd3a6", "cream": "#fbf0da", "white": "#fffaf0", "steel": "#9aa6b2", "slate": "#5f6d7e"}
HEX = {v: i for i, v in enumerate(PALETTE.values())}
BOX = {"floor": "0 0 200 380", "over": "0 0 300 300"}
GEOM = {"path": ["d"], "circle": ["cx", "cy", "r"], "ellipse": ["cx", "cy", "rx", "ry"], "rect": ["x", "y", "width", "height", "rx", "ry"],
        "line": ["x1", "y1", "x2", "y2"], "polyline": ["points"], "polygon": ["points"]}
PAINT = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "opacity"]
f = lambda v: ("%.1f" % float(v)).rstrip("0").rstrip(".")

def to_path(tag, a):
    g = lambda k, d=0.0: float(a.get(k, d))
    if tag == "path": return re.sub(r"\s+", " ", a["d"]).strip()
    if tag in ("circle", "ellipse"):
        cx, cy = g("cx"), g("cy"); rx = g("r") if tag == "circle" else g("rx"); ry = g("r") if tag == "circle" else g("ry")
        return f"M{f(cx-rx)} {f(cy)}A{f(rx)} {f(ry)} 0 1 0 {f(cx+rx)} {f(cy)}A{f(rx)} {f(ry)} 0 1 0 {f(cx-rx)} {f(cy)}Z"
    if tag == "rect":
        x, y, w, h = g("x"), g("y"), g("width"), g("height"); r = min(float(a.get("rx", a.get("ry", 0)) or 0), w / 2, h / 2)
        if r <= 0: return f"M{f(x)} {f(y)}H{f(x+w)}V{f(y+h)}H{f(x)}Z"
        return (f"M{f(x+r)} {f(y)}H{f(x+w-r)}A{f(r)} {f(r)} 0 0 1 {f(x+w)} {f(y+r)}V{f(y+h-r)}A{f(r)} {f(r)} 0 0 1 {f(x+w-r)} {f(y+h)}"
                f"H{f(x+r)}A{f(r)} {f(r)} 0 0 1 {f(x)} {f(y+h-r)}V{f(y+r)}A{f(r)} {f(r)} 0 0 1 {f(x+r)} {f(y)}Z")
    if tag == "line": return f"M{f(g('x1'))} {f(g('y1'))}L{f(g('x2'))} {f(g('y2'))}"
    n = [f(v) for v in re.findall(r"-?\d*\.?\d+", a["points"])]
    pts = [f"{n[i]} {n[i+1]}" for i in range(0, len(n) - 1, 2)]
    return "M" + "L".join(pts) + ("Z" if tag == "polygon" else "")

def load(pid):
    errs, ops = [], []
    path = ROOT / f"props/svg/{pid}.svg"
    if pid not in META: return [f"unknown id {pid}"], None
    if not path.exists(): return ["file missing"], None
    place = META[pid][2]
    try: root = ET.parse(path).getroot()
    except ET.ParseError as e: return [f"not valid XML: {e}"], None
    want = BOX.get(place, "0 0 200 200")
    if root.get("viewBox") != want: errs.append(f'viewBox must be "{want}"')
    grip = root.get("data-grip")
    if place in ("hand", "over") and not re.fullmatch(r"\d+(\.\d)?,\d+(\.\d)?( \d+(\.\d)?,\d+(\.\d)?)?", grip or ""): errs.append("needs data-grip")
    for el in root:
        if not isinstance(el.tag, str): continue
        tag = el.tag.split("}")[-1]
        if tag not in GEOM: errs.append(f"<{tag}> is not allowed"); continue
        a = el.attrib
        extra = [k for k in a if k not in GEOM[tag] + PAINT]
        if extra: errs.append(f"<{tag}> has {extra}")
        fill, stroke = a.get("fill", ""), a.get("stroke", "")
        for c in (fill, stroke):
            if c not in ("", "none") and c.lower() not in HEX: errs.append(f"colour {c} is not in the palette")
        if not fill: errs.append(f"<{tag}> without fill (write fill=\"none\" for strokes)")
        try:
            ops.append([HEX.get(fill.lower(), -1), to_path(tag, a), HEX.get(stroke.lower(), -1), float(a.get("stroke-width", 0) or 0) if stroke not in ("", "none") else 0,
                        float(a.get("opacity", 1)), {"round": 1}.get(a.get("stroke-linecap", ""), 0)])
        except Exception as e: errs.append(f"<{tag}> geometry: {e}")
    if not 3 <= len(ops) <= 34: errs.append(f"{len(ops)} shapes (aim for 5 to 16, at most 34)")
    return errs, {"p": place, "g": [[float(v) for v in p.split(",")] for p in grip.split()] if grip else None, "o": ops}

pack = "--pack" in sys.argv
ids = [a for a in sys.argv[1:] if not a.startswith("--")] or list(META)
bad, out = 0, {}
for pid in ids:
    errs, op = load(pid)
    if errs: bad += 1; print("FAIL", pid, "; ".join(dict.fromkeys(errs)))
    else: out[pid] = op
print(f"{len(ids) - bad}/{len(ids)} passed")
if pack and out:
    json.dump({"palette": list(PALETTE.values()), "props": out}, open(ROOT / "site/data/props.json", "w"), separators=(",", ":"))
    print("packed", (ROOT / "site/data/props.json").stat().st_size, "bytes")
sys.exit(1 if bad else 0)
