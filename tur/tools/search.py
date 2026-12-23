"""Build the word index behind the search page: data/find/<shard>.json, data/find/docs.json.
A document is one note, seif or paragraph; prefaces and appendices follow the notes of their siman. Words that differ
only by prefix letters, by matres lectionis or by a plural ending share a shard, so that a query needs few files.
Run: python3 -I search.py"""
import collections, json, os, re, shutil, sys

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
SHARDS = 64
WORD = re.compile(r'''[א-ת][א-ת"'״׳]*''')
QUOTES = str.maketrans('', '', '"\'״׳')
DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
MIDDLE = str.maketrans('ךםןףץ', 'כמנפצ')
COMMON = .06   # a word found in more than this share of the documents does not narrow a search


def words(text):
    return {w for w in (m.translate(QUOTES) for m in WORD.findall(re.sub(r'\{\d+\}', '', text))) if len(w) > 1}


def keys(w):
    """Vav and yod off, then prefix letters off; of a word that has nothing else, its last letter. Then the ending of a feminine
    or a plural off. shard() in js/search.js is the same rule. The one word it would miss is a double vav or yod after
    prefixes (the letter vav), so that has two keys."""
    x = re.sub('[וי]', '', w)
    k = re.sub('(.)[הםת]$', r'\1', x.lstrip('שהבלמכד') or x[-1:] or 'ו')
    k = k[:-1] + k[-1].translate(MIDDLE)
    return {k, 'ו'} if re.fullmatch('[ושהבלמכד]*[וי]{2}', w) else {k}


def shard(k):
    h = 0
    for c in k:
        h = (h * 31 + ord(c)) % 1000003
    return h % SHARDS


def pack(ids):
    out, last = '', -1
    for i in ids:
        d, last = i - last - 1, i
        while d > 31:
            out += DIGITS[32 + (d & 31)]
            d >>= 5
        out += DIGITS[d]
    return out


WHO = dict(sa='שולחן ערוך', bi='בן איש חי', kh='כף החיים', yy='ילקוט יוסף', rm='הרמ״א', mb='משנה ברורה', bh='ביאור הלכה', ah='ערוך השולחן', ci='חזון איש', im='אגרות משה')


def docs():
    """(book, siman, text) in the order the page counts them."""
    def load(sub, book=None):
        for k in range(70):
            p = f'{OUT}/{sub}{k}.json'
            if os.path.exists(p):
                x = json.load(open(p))
                yield from x[book] if book else x
    for book in ('sa', 'rm'):
        for r in load('sa/'):
            for s in r['s']:
                yield book, r['n'], ' '.join(t for k, t in s if (k == 1) == (book == 'rm'))
    for r in load('biur/'):
        yield 'biur', r['n'], ' '.join([r['t']] + [t for t, *_ in r.get('r', [])])
    for r in load('biur/'):
        for _, title, rows, *apart in r.get('q', []):
            yield 'now', r['n'], ' '.join([title] + [f'{WHO[who]} {text}' for who, text, *_ in rows] + apart)
    for b, sub in (('mb', 'mb/'), ('bh', 'mb/'), ('kh', 'kh/'), ('ma', 'ah/'), ('tz', 'ah/'), ('ah', 'ah/')):
        for r in load(sub, b if sub != 'kh/' else None):
            for c in r['c']:
                yield b, r['n'], c[1] + ' ' + c[2]
            for t in r.get('p', []) + [' '.join(x) for x in r.get('x', [])]:
                yield b, r['n'], t
    for u, x in enumerate(x for k in range(20) for x in json.load(open(f'{OUT}/bi/{k}.json'))):
        for s in x['s']:
            yield 'bi', u, ' '.join(s)
    for part, book in (('tur', 'tur'), ('by', 'by'), ('bach', 'bach')):
        for r in load(''):
            for p in r[part]:
                yield book, r['n'], ''.join(t[0] for t in p)


def main():
    counts, index, n = collections.OrderedDict(), collections.defaultdict(list), 0
    for book, s, text in docs():
        counts.setdefault(book, collections.Counter())[s] += 1
        for w in words(text):
            index[w].append(n)
        n += 1
    files = collections.defaultdict(dict)
    for w, ids in index.items():
        for k in {shard(k) for k in keys(w)}:
            files[k][w] = 0 if len(ids) > n * COMMON else pack(ids)
    shutil.rmtree(OUT + '/find', ignore_errors=True)
    os.mkdir(OUT + '/find')
    size = 0
    for k, d in files.items():
        s = json.dumps(dict(sorted(d.items())), ensure_ascii=False, separators=(',', ':'))
        size += len(s.encode())
        open(f'{OUT}/find/{k}.json', 'w').write(s)
    top = {b: [c[i] for i in range(0, max(c) + 1)] for b, c in counts.items()}
    json.dump(top, open(OUT + '/find/docs.json', 'w'), separators=(',', ':'))
    print({b: sum(c.values()) for b, c in counts.items()}, 'words', len(index), 'common', sum(1 for v in index.values() if len(v) > n * COMMON),
          'MB %.1f' % (size / 1e6), 'largest KB', max(os.path.getsize(f'{OUT}/find/{k}.json') for k in files) // 1000)


if __name__ == '__main__':
    main()
