"""Download the source editions into a directory (default ./raw).

Shulchan Arukh and the later authorities come from Sefaria's public export; only editions marked public domain or
CC BY-SA are used, plus two whose authors died more than 70 years ago (see books.json). For the 186 simanim that
Sefaria's public-domain Mishnah Berurah lacks, the text comes from Hebrew Wikisource."""
import json, os, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from api import get

RAW = sys.argv[1] if len(sys.argv) > 1 else 'raw'
H = 'json/Halakhah/'
C = H + 'Shulchan Arukh/Commentary/'
LEM = 'Maginei Eretz Shulchan Aruch Orach Chaim, Lemberg, 1893.json'
FILES = {
    'sa_lem': H + 'Shulchan Arukh/Shulchan Arukh, Orach Chayim/Hebrew/' + LEM,
    'mb_oyw': C + 'Mishnah Berurah/Mishnah Berurah/Hebrew/On Your Way.json',
    'mb_m': C + 'Mishnah Berurah/Mishnah Berurah/Hebrew/merged.json',
    'bh': C + 'Mishnah Berurah/Biur Halacha/Hebrew/Biur Halacha.json',
    'kh_m': C + 'Kaf HaChayim/Kaf HaChayim on Shulchan Arukh, Orach Chayim/Hebrew/merged.json',
    'ky': C + 'Kol Yaakov on Shulchan Arukh/Hebrew/Jerusalem, 1910.json',
    'bic_m': H + 'Ben Ish Hai/Hebrew/merged.json',
    'ma': C + 'Magen Avraham/Magen Avraham/Hebrew/Magen Avraham.json',
    'taz': C + 'Turei Zahav/Turei Zahav on Shulchan Arukh, Orach Chayim/Hebrew/' + LEM,
    'ahs': H + 'Arukh HaShulchan/Hebrew/Arukh HaShulchan, Orach Chayim -- Wikisource.json',
}


def fetch(k):
    to = f'{RAW}/{k}.json'
    if not os.path.exists(to):
        urllib.request.urlretrieve('https://storage.googleapis.com/sefaria-export/' + urllib.parse.quote(FILES[k]), to + '.part')
        os.replace(to + '.part', to)


def mishnah_berurah():
    """Simanim missing from the public-domain edition, as wikitext: {title: text}."""
    to = f'{RAW}/mbw.json'
    if os.path.exists(to):
        return
    names = {x['n']: x['h'] for x in json.load(open(os.path.join(os.path.dirname(__file__), '../data/index.json')))}
    pd, full = (json.load(open(f'{RAW}/{k}.json'))['text'][''] for k in ('mb_oyw', 'mb_m'))
    need = [i + 1 for i in range(697) if any(not (j < len(pd[i]) and pd[i][j]) for j in range(len(full[i])))]
    out = {}
    for a in range(0, len(need), 50):
        d = get(deadline=900, action='query', prop='revisions', rvprop='content', rvslots='main', redirects=1,
                titles='|'.join('משנה ברורה על אורח חיים ' + names[n] for n in need[a:a + 50]))
        for p in d['query']['pages']:
            out[p['title']] = p['revisions'][0]['slots']['main']['content']
    json.dump(out, open(to + '.part', 'w'), ensure_ascii=False)
    os.replace(to + '.part', to)


if __name__ == '__main__':
    os.makedirs(RAW, exist_ok=True)
    with ThreadPoolExecutor(6) as ex:
        list(ex.map(fetch, FILES))
    mishnah_berurah()
    print('done')
