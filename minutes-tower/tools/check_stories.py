#!/usr/bin/env python3
"""Validate story batches. Usage: check_stories.py stories/batches/03.json [more...]"""
import json, re, sys, pathlib, collections

ROOT = pathlib.Path(__file__).resolve().parent.parent
MOODS = "calm happy sly worried sad sleepy surprised proud focused inlove".split()
WEAR = ["", *"pajamas apron uniform raincoat scarf robe suit overalls sweater hat".split()]
AGES = ["child", "adult", "old"]
BANNED = ["אינטרנט", "סמארטפון", "טלוויזיה", "מחשב", "מכונית", "וויי", "wifi", "תפיל", "מתפלל", "בית כנסת", "אלוהים", "אלהים", "כנסייה", "מסגד",
          "חייל", "צבא", "מלחמה", "רובה", "דיאט", "קלורי", "תרופ", "סרטן", "מחלה", "בית חולים", "יין", "בירה", "וודקה", "סיגרי", "מת ", "מתה ", "מוות",
          "קבר", "הרג", "רצח", "סקס", "עירומ", "חנוכ", "פורים", "כריסמס", "רמדאן", "מעלית", "מדרגות", "מונית", "אוטובוס"]
sched = {s["id"]: s for s in json.load(open(ROOT / "stories/schedule.json"))["stories"]}
FORMULA = ["לא יודע", "כבר ", "בסתר", "מתברר"]

def check(path):
    errs, warns = [], []
    data = json.load(open(path))
    n = int(pathlib.Path(path).stem.split(".")[0]) if pathlib.Path(path).stem.split(".")[0].isdigit() else None
    want = {i for i, s in sched.items() if s["batch"] == n} if n else {s["id"] for s in data}
    got = [s.get("id") for s in data]
    if set(got) != want:
        errs.append(f"ids: missing {sorted(want - set(got))[:12]} extra {sorted(set(got) - want)[:12]}")
    if len(set(got)) != len(got):
        errs.append("duplicate ids")
    starts, forms, texts = collections.Counter(), collections.Counter(), {}
    ages, moods, gend = collections.Counter(), collections.Counter(), collections.Counter()
    for s in data:
        for k in "ab":
            h, me, other = s.get(k) or {}, "{%s}" % k.upper(), "{%s}" % ("B" if k == "a" else "A")
            where = f'{s.get("id")}{k}'
            t = h.get("text", "")
            if t.count(me) != 1: errs.append(f"{where}: own placeholder {me} must appear exactly once")
            if t.count(other) > 1: errs.append(f"{where}: {other} appears more than once")
            if re.search(r"\{(?![AB]\})", t): errs.append(f"{where}: unknown placeholder")
            if not 34 <= len(t) <= 130: errs.append(f"{where}: length {len(t)} (want 40–125)")
            if re.search(r"[—–!]", t): errs.append(f"{where}: long dash or exclamation mark")
            if re.search(r"[\u0591-\u05C7]", t): errs.append(f"{where}: niqqud")
            if re.search(r"[A-Za-z]", re.sub(r"\{[AB]\}", "", t)): errs.append(f"{where}: latin letters")
            if t and t[-1] not in ".?\"": errs.append(f"{where}: must end with . or ?")
            if h.get("g") not in ("m", "f"): errs.append(f"{where}: g")
            if h.get("age") not in AGES: errs.append(f"{where}: age")
            if h.get("mood") not in MOODS: errs.append(f"{where}: mood")
            if h.get("wear", "") not in WEAR: errs.append(f"{where}: wear {h.get('wear')!r}")
            for b in BANNED:
                if b in " " + t + " " and not (b == "יין" and "עניין" in t) and not (b == "יין" and re.search(r"[א-ת]יין", t)): warns.append(f"{where}: check word {b!r}: {t}")
            starts["name" if t.startswith("{") else "other"] += 1
            for f in FORMULA: forms[f] += f in t
            if t in texts: errs.append(f"{where}: same text as {texts[t]}")
            texts[t] = where
            ages[h.get("age")] += 1; moods[h.get("mood")] += 1; gend[h.get("g")] += 1
    total = max(1, sum(starts.values()))
    if starts["name"] / total > 0.62: warns.append(f'{starts["name"]}/{total} halves start with a name (aim for about half)')
    for f, c in forms.items():
        if c > total * 0.05: warns.append(f"formula {f!r} used {c} times")
    print(f"{path}: {len(data)} stories, {len(errs)} errors, {len(warns)} warnings | ages {dict(ages)} | gender {dict(gend)} | moods {dict(moods)}")
    for e in errs[:40]: print("  ERROR", e)
    for w in warns[:25]: print("  warn ", w)
    return not errs

ok = all([check(p) for p in sys.argv[1:]])
sys.exit(0 if ok else 1)
