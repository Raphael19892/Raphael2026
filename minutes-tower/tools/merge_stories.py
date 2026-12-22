#!/usr/bin/env python3
"""Give every resident a name and write the page's story files: site/data/hours/00.json ... 23.json.

One file per floor, one line per minute: [text, g, age, mood, wear, prop, minute of the other half].
Names are chosen by gender and age, never twice on one floor, and always the same for the same input.
--draft allows missing batches: their minutes stay null, and the page says that the resident is still moving in.
"""
import json, pathlib, sys, random, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
NAMES = {
 "f old": "ציפורה שושנה בתיה פנינה חדווה צילה גאולה זהבה ברוריה רבקה לאה נחמה אסתר פרידה רוזה סימה שולמית צביה כרמלה דליה הניה גיטה בלומה פולה אלגרה לונה סוליקה מרים חנה רחל שרה דינה מינה זיסל קלרה ארנה רינה יוכבד בלה סטלה מתילדה גילה אירנה יהודית עדה נעמי הלנה פאני לילי שפרה מרגלית תקווה",
 "m old": "זליג נחום צבי שמואל יחזקאל מנחם אליעזר יהושע עזרא מרדכי פנחס זלמן אברהם נפתלי גדעון ראובן שלמה עמנואל סלים אלברט זכריה חנוך צדוק יעקב בנימין אהרון שבתאי ניסים קלמן הרצל יצחק אפרים דוד יוסף שמעון ישעיהו משה אנזו מוריס יחיאל עובדיה אליהו לאון מנשה ברנרד יהודה",
 "f adult": "נועה מאיה יעל מיכל רונית ענת גלית הילה אורלי דנה ליאת סיגל עינת טלי רותם ענבל נגה אביגיל תמר הדס אפרת איילת מירב נטע גילי סמדר לימור אורית דורית אילנה יסמין סיון מורן לירון רינת איריס דפנה אסנת כרמית נילי רוני שלומית אלינור חגית רעות עופרה ליהי קורין לובה נטשה סבטה גולי סלמא נדין לילך ציפי נורית חמוטל עדנה שרון רחלי אורנה שגית תמי ריקי מיה דריה לאורה אנה הלה עמליה אורטל מירי סיוון אביטל מרסל יוליה",
 "m adult": "יואב עידו אורי דני איתי רועי אלון עומר ניר אסף גיא תומר עמית דורון אילן יוסי אבי אמיר נדב עוזי שאול יגאל חנן בועז יובל אלכס סרגיי איציק רמי כרים סמיר ליאור עופר אייל מתן יריב אודי אהוד חגי נועם דן צחי קובי אורן ליאון מקס פליקס יורם איתמר דקל רענן נמרוד אופיר נתי גבי אליק סשה מיכה שגיא חזי פיני אבנר זאביק רומן אדוארד מנדי שלומי בני אלדד יהונתן אנטון גלעד",
 "f child": "מיקה ליה תמרה רוני גאיה דניאלה ליבי ענבר יערה טליה הללי נינה רומי מילי נעמה נויה מאיה לולי יולי אמילי דורי נטע תהל לילי סופי אביה רותי זואי מיכלי נועה אלונה עדן סתיו עלמה תמי יובלי",
 "m child": "איתן יונתן דניאל נועם יהלי עומרי נרי יואב עילאי בארי איתי יותם מיכאל הראל נדב עמרי ירון ניב אביתר איליי יונתי טומי נוני רועי אורי אסף אלון עידו גיורא ליאם תומי שמוליק דודו יואל בנצי",
}
NAMES = {k: v.split() for k, v in NAMES.items()}
draft = "--draft" in sys.argv
sched = json.load(open(ROOT / "stories/schedule.json"))
floors = json.load(open(ROOT / "languages/floors/floors.json"))["floors"]
fixes = json.load(open(ROOT / "stories/fixes.json")) if (ROOT / "stories/fixes.json").exists() else {}
mins = lambda t: int(t[:2]) * 60 + int(t[3:])

people = {}                                                # minute -> record without a name yet
missing = []
stories = {}
for p in sorted((ROOT / "stories/batches").glob("[0-9][0-9].json")):
    for s in json.load(open(p)): stories[s["id"]] = s
for sid, s in stories.items():
    for k in "ab":
        if f"{sid}{k}" in fixes: s[k].update(fixes[f"{sid}{k}"])
for slot in sched["stories"]:
    s = stories.get(slot["id"])
    ta, tb = mins(slot["a"]["t"]), mins(slot["b"]["t"])
    if not s:
        missing.append(slot["id"]); continue
    pa, pb = slot["a"]["prop"], slot["b"]["prop"]
    if s.get("swap"): pa, pb = pb, pa
    people[ta] = dict(s["a"], prop=pa, pair=tb, role="A", id=slot["id"])
    people[tb] = dict(s["b"], prop=pb, pair=ta, role="B", id=slot["id"])

# names: least used first, seeded so that a rebuild gives the same people
rnd, used, name = random.Random(1440), {}, {}
for m in sorted(people):
    r = people[m]; h = m // 60; pool = NAMES[f'{r["g"]} {r["age"]}'][:]; rnd.shuffle(pool)
    here = {name[x] for x in range(h * 60, m) if x in name} | {name.get(r["pair"])}
    free = [n for n in pool if n not in here] or pool
    name[m] = min(free, key=lambda n: used.get(n, 0)); used[name[m]] = used.get(name[m], 0) + 1

out = [[None] * 60 for _ in range(24)]
for m, r in people.items():
    a, b = (m, r["pair"]) if r["role"] == "A" else (r["pair"], m)
    t = r["text"].replace("{A}", name[a]).replace("{B}", name[b])
    assert "{" not in t, t
    out[m // 60][m % 60] = [t, r["g"], r["age"], r["mood"], r.get("wear", ""), r["prop"], r["pair"]]
langs = {l["hour"]: l for l in json.load(open(ROOT / "stories/languages.json"))}
for i in range(0, len(langs), 2):
    pair = list(langs.values())[i:i + 2]
    for me, other in (pair, pair[::-1]):
        assert floors[me["hour"]]["name"] in me["text"], me
        out[me["hour"]][me["hour"]] = [me["text"], "f", me["age"], me["mood"], me["wear"], me["prop"], other["hour"] * 61]
d = ROOT / "site/data/hours"; d.mkdir(parents=True, exist_ok=True)
empty = 0
for h, rows in enumerate(out):
    empty += rows.count(None)
    (d / f"{h:02d}.json").write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]\n")
print(f"{len(people) + 24} residents, {empty} empty, {len(set(name.values()))} names, most used {max(used.values(), default=0)} times; {sum(p.stat().st_size for p in d.iterdir())} bytes")
sys.exit(1 if empty and not draft else 0)
