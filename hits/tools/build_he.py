"""Build the Hebrew catalog (hits/data/catalog-he.json) from Hebrew Wikipedia's
"מצעד הפזמונים העברי השנתי" pages (Israel Radio / Reshet Gimel annual Hebrew chart).

Usage: build_he.py <dir with raw wikitext files: first line = page title> <artist_genres.json or -> <out.json>
Rows: [title, performer, year, rank, genre_index, writers, wiki_page_of_song_or_empty]
"""
import json, os, re, sys

GENRES = ["פופ", "רוק", "מזרחית וים תיכונית", "היפ הופ", "זמר עברי", "שירה יהודית וחסידית", "פולק ובלוז", "לא ידוע"]

LINK = re.compile(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]")
YEAR = re.compile(r"^==+\s*ה'[^=]*?-(\d{4})\s*==+\s*$")
ITEM = re.compile(r"^\*\s*(\d+)\.\s*(.+)$")          # "* 12. ..." explicit rank
AUTO = re.compile(r"^(?:\|\s*תוכן\s*=\s*)?#\s*(.+)$")  # "# ..." auto-numbered list

def plain(s):
    s = LINK.sub(lambda m: m.group(2) or m.group(1), s)
    s = re.sub(r"<ref[^>]*/>|<ref.*?</ref>|\{\{.*?\}\}|'''?|<[^>]+>", "", s)
    return re.sub(r"\s+", " ", s).strip()

def first_link_targets(s):
    return [m.group(1).strip() for m in LINK.finditer(s)]

def parse(text):
    year, out, auto = None, [], 0
    for line in text.splitlines():
        line = line.strip()
        if re.match(r"^==+[^=]*(עשור|נתונים|הערות|ראו גם|קישורים)", line):
            year = None; continue          # decade summaries and appendices are not annual charts
        m = YEAR.match(line)
        if m:
            year = int(m.group(1)); auto = 0; continue
        m, a = ITEM.match(line), AUTO.match(line)
        if a and not m:
            auto += 1; rank, rest = auto, a.group(1)
        elif m:
            auto = 0; rank, rest = int(m.group(1)), m.group(2)
        else:
            auto = 0; continue
        if not year:
            continue
        # "title" – performer (writers)
        tm = re.match(r'^"(.+?)"\s*[–—-]\s*(.+)$', rest)
        if not tm:
            continue
        raw_title, raw_perf = tm.group(1), tm.group(2)
        wm = re.match(r"^(.*?)\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*$", raw_perf)
        perf_raw, writers_raw = (wm.group(1), wm.group(2)) if wm else (raw_perf, "")
        song_links = first_link_targets(raw_title)
        out.append({
            "title": plain(raw_title), "performer": plain(perf_raw), "writers": plain(writers_raw),
            "year": year, "rank": rank, "song_page": song_links[0] if song_links else "",
            "artist_pages": first_link_targets(perf_raw),
        })
    return out

def main(src, genres_path, out):
    rows = []
    for f in sorted(os.listdir(src)):
        rows += parse(open(os.path.join(src, f), encoding="utf-8").read())
    ag = json.load(open(genres_path, encoding="utf-8")) if genres_path != "-" else {}
    best = {}
    for r in rows:   # several annual charts per year: keep the best rank per song and year
        k = (r["title"], r["performer"], r["year"])
        if k not in best or r["rank"] < best[k]["rank"]:
            best[k] = r
    rows = list(best.values())
    data = []
    for r in rows:
        g = next((ag[a] for a in r["artist_pages"] if a in ag), GENRES.index("לא ידוע"))
        data.append([r["title"], r["performer"], r["year"], r["rank"], g, r["writers"], r["song_page"]])
    data.sort(key=lambda r: (-r[2], r[3]))
    years = sorted({r[2] for r in data})
    json.dump({
        "note": f"המצעדים העבריים השנתיים ({years[0]}–{years[-1]}) של רשת ג', גלי צה\"ל, גלגלצ ותחנות נוספות, לפי ויקיפדיה העברית. כשבאותה שנה השיר הופיע בכמה מצעדים, מוצג המקום הטוב ביותר. הז'אנר נקבע לפי הקטגוריות של האמן בוויקיפדיה, ולכן הוא של האמן ולא של השיר הספציפי.",
        "source": "https://he.wikipedia.org/wiki/מצעד_הפזמונים_העברי_השנתי",
        "genres": GENRES, "rows": data}, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(data), "songs", years[0], "-", years[-1])
    return rows

if __name__ == "__main__":
    main(*sys.argv[1:4])
