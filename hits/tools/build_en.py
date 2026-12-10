"""Build the English catalog (hits/data/catalog-en.json) from public datasets.

Inputs (download first, paths as args):
  hot100.csv  - Billboard Hot 100 weekly charts 1958-today
               https://raw.githubusercontent.com/utdata/rwd-billboard-data/main/data-out/hot-100-current.csv
  af.csv      - TidyTuesday 2021-09-14 audio_features.csv (Spotify genres + track ids, up to 2021)
               https://raw.githubusercontent.com/rfordatascience/tidytuesday/master/data/2021/2021-09-14/audio_features.csv

Output: one row per song that reached the top 40:
  [title, artist, year, peak, weeks_on_chart, weeks_at_no1, genre_index, spotify_track_id]
"""
import csv, json, sys, ast, re
from collections import Counter

GENRES = ["פופ", "רוק", "היפ הופ", "R&B וסול", "קאנטרי", "דאנס ואלקטרוני", "פולק", "לטיני", "ג'אז ובלוז", "לא ידוע", "מטאל ורוק כבד"]
# keyword -> genre index. Checked against every Spotify artist-genre tag; the most-hit category wins.
RULES = [
    (("hip hop", "rap", "trap", "drill", "crunk", "bounce", "g funk"), 2),
    (("country", "bluegrass", "honky"), 4),
    (("r&b", "soul", "funk", "motown", "quiet storm", "new jack", "doo-wop", "gospel"), 3),
    (("rock", "punk", "grunge", "british invasion", "alternative", "indie", "new wave", "emo", "surf"), 1),
    (("latin", "reggaeton", "salsa", "bachata", "mexican", "tropical"), 7),
    (("edm", "house", "dance", "electro", "techno", "disco", "trance", "dubstep", "eurodance", "hi-nrg"), 5),
    (("folk", "singer-songwriter", "americana"), 6),
    (("jazz", "blues", "swing", "big band", "lounge"), 8),
    (("pop", "adult standards", "boy band", "girl group", "easy listening", "bubblegum"), 0),
]

HEAVY = ("metal", "hard rock", "thrash", "stoner rock")
SOFT = ("soft rock", "mellow gold", "yacht rock", "neo mellow", "funk metal")

def genre_of(tags):
    # Metal / hard rock: any heavy tag, unless the artist also carries soft-rock tags
    # (Spotify tags Journey or The Doobie Brothers "hard rock" too).
    if any(h in t for t in tags for h in HEAVY) and not any(x in t for t in tags for x in SOFT):
        return 10
    score = Counter()
    for t in tags:
        for kws, g in RULES:
            if any(k in t for k in kws):
                score[g] += 1
                break
    return score.most_common(1)[0][0] if score else 9

def main(hot100, af, out):
    feats = {}
    with open(af, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            try:
                tags = ast.literal_eval(r["spotify_genre"]) if r["spotify_genre"] not in ("", "NA") else []
            except (ValueError, SyntaxError):
                tags = []
            tid = r["spotify_track_id"] if r["spotify_track_id"] != "NA" else ""
            feats[(r["song"].lower(), r["performer"].lower())] = (genre_of(tags), tid)

    songs = {}
    last = ""
    with open(hot100, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            # same song can appear with different punctuation ("Born In The USA" / "U.S.A.")
            k = (re.sub(r"[^a-z0-9]", "", r["title"].lower()), re.sub(r"[^a-z0-9]", "", r["performer"].lower()))
            year = int(r["chart_week"][:4])
            last = max(last, r["chart_week"])
            s = songs.setdefault(k, {"year": year, "peak": 101, "wks": 0, "no1": 0, "name": (r["title"], r["performer"])})
            if year < s["year"]:
                s["year"], s["name"] = year, (r["title"], r["performer"])
            s["peak"] = min(s["peak"], int(r["peak_pos"]))
            s["wks"] = max(s["wks"], int(r["wks_on_chart"]))
            if r["current_week"] == "1":
                s["no1"] += 1

    rows = []
    for s in songs.values():
        title, artist = s["name"]
        if s["peak"] > 40:
            continue
        g, tid = feats.get((title.lower(), artist.lower()), (9, ""))
        rows.append([title, artist, s["year"], s["peak"], s["wks"], s["no1"], g, tid])
    rows.sort(key=lambda r: (-r[2], r[3]))
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"source": "Billboard Hot 100 (utdata/rwd-billboard-data); genres: Spotify via TidyTuesday 2021",
                   "updated": ".".join(reversed(last.split("-"))), "genres": GENRES, "rows": rows}, f, ensure_ascii=False, separators=(",", ":"))
    print(len(rows), "songs;", Counter(GENRES[r[6]] for r in rows).most_common())

if __name__ == "__main__":
    main(*sys.argv[1:4])
