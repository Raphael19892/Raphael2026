#!/usr/bin/env python3
"""Pair up the 1,440 minutes of the day into 720 two-part stories.

Every story lives in two apartments: half A at one minute, half B at another.
The 24 "mirror minutes" (00:00, 01:01 ... 23:23) belong to the programming
languages themselves and are paired by hand. The other 1,416 minutes are paired
here, with a mix of gaps so that a visitor can finish some stories within minutes
and has to come back hours later for others.
"""
import json, random, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
rng = random.Random(1440)
DAY = 1440
hhmm = lambda m: f"{m // 60:02d}:{m % 60:02d}"

LANG_PAIRS = [(0, 23), (1, 8), (2, 14), (3, 9), (4, 5), (6, 16), (7, 11), (10, 21), (12, 20), (13, 15), (17, 18), (19, 22)]
mirror = {h * 60 + h for h in range(24)}
free = set(range(DAY)) - mirror

# (weight, shortest gap, longest gap) in minutes
GAPS = [(0.27, 3, 9), (0.15, 10, 55), (0.30, 60, 360), (0.28, 361, 720)]

def pick_gap():
    x, acc = rng.random(), 0
    for w, lo, hi in GAPS:
        acc += w
        if x < acc:
            return lo, hi
    return GAPS[-1][1:]

pairs, order = [], sorted(free)
rng.shuffle(order)
for m in order:
    if m not in free:
        continue
    free.discard(m)
    for _ in range(40):
        lo, hi = pick_gap()
        g = rng.randint(lo, hi) * rng.choice((1, -1))
        o = (m + g) % DAY
        if o in free:
            break
    else:
        o = min(free, key=lambda x: abs(((x - m + 720) % DAY) - 720 - 200))
    free.discard(o)
    pairs.append((m, o))
assert not free and len(pairs) == 708

# Which half is told as "A" is random, so either one may be met first.
props = json.load(open(ROOT / "props/props.json"))["props"]
bag = (list(props) * 10)[: 2 * len(pairs)]
for _ in range(500):
    rng.shuffle(bag)
    at = {}
    for (a, b), pa, pb in zip(pairs, bag[0::2], bag[1::2]):
        at[a], at[b] = pa, pb
    same = [i for i, (pa, pb) in enumerate(zip(bag[0::2], bag[1::2])) if pa == pb]
    near = sum(at.get(m) == at.get(m + d) for m in range(DAY) for d in range(1, 5) if m in at)
    if not same and near < 40:
        break
# repair near repeats by swapping
def clashes(m):
    return any(at.get(m) == at.get((m + d) % DAY) for d in range(-6, 7) if d)
mins = list(at)
for m in mins:
    tries = 0
    while clashes(m) and tries < 400:
        o = rng.choice(mins); tries += 1
        at[m], at[o] = at[o], at[m]
        if clashes(o) or clashes(m):
            at[m], at[o] = at[o], at[m]
partner = {}
for a, b in pairs:
    partner[a], partner[b] = b, a
for a, b in pairs:                       # no story may use one prop twice
    while at[a] == at[b]:
        o = rng.choice(mins); at[a], at[o] = at[o], at[a]

rng.shuffle(pairs)
BATCHES = 12
stories = []
for i, (a, b) in enumerate(pairs):
    stories.append({"id": i + 13, "batch": i % BATCHES + 1,
                    "a": {"t": hhmm(a), "prop": at[a]}, "b": {"t": hhmm(b), "prop": at[b]}})
langs = [{"id": i + 1, "a": {"t": hhmm(a * 61)}, "b": {"t": hhmm(b * 61)}} for i, (a, b) in enumerate(LANG_PAIRS)]
json.dump({"languages": langs, "stories": stories}, open(ROOT / "stories/schedule.json", "w"), ensure_ascii=False, indent=0)

for n in range(1, BATCHES + 1):
    todo = [{"id": s["id"], "a": {**s["a"], "prop_he": props[s["a"]["prop"]][0]}, "b": {**s["b"], "prop_he": props[s["b"]["prop"]][0]}}
            for s in stories if s["batch"] == n]
    with open(ROOT / f"stories/batches/{n:02d}.todo.txt", "w") as f:
        for s in todo:
            f.write(f'{s["id"]}  A {s["a"]["t"]} {s["a"]["prop"]} ({s["a"]["prop_he"]})  |  B {s["b"]["t"]} {s["b"]["prop"]} ({s["b"]["prop_he"]})\n')

seen = sorted(m for p in pairs for m in p) + sorted(mirror)
assert sorted(seen) == list(range(DAY))
gaps = [min((a - b) % DAY, (b - a) % DAY) for a, b in pairs]
print("pairs", len(pairs), "| gaps ≤9:", sum(g <= 9 for g in gaps), "10–59:", sum(10 <= g < 60 for g in gaps),
      "1–6h:", sum(60 <= g <= 360 for g in gaps), "6h+:", sum(g > 360 for g in gaps))
print("near prop repeats:", sum(clashes(m) for m in mins))
