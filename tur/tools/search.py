"""Build the word index behind the search page: data/find/<shard>.json, data/find/docs.json.
A document is one note, seif or paragraph. Words that differ only by prefix letters or by matres lectionis share a shard,
so that a query needs one file per word.
Run: python3 -I search.py"""
import collections, json, os, re, shutil, sys

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
SHARDS = 64
WORD = re.compile(r'''[א-ת][א-ת"'״׳]*''')
QUOTES = str.maketrans('', '', '"\'״׳')
DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
COMMON = .06   # a word found in more than this share of the documents does not narrow a search


def words(text):
    return {w for w in (m.translate(QUOTES) for m in WORD.findall(re.sub(r'\{\d+\}', '', text))) if len(w) > 1}


def key(w):
    """Prefix letters off, then inner vav and yod off."""
    while len(w) > 2 and w[0] in 'ושהבלמכד':
        w = w[1:]
    return w[0] + re.sub('[וי]', '', w[1:])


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


def docs():
    """(book, siman, text) in the order the page counts them."""
    def load(sub, book=None):
        for k in range(70):
            p = f'{OUT}/{sub}{k}.json'
            if os.path.exists(p):
                x = json.load(open(p))
                yield from x[book] if book else x
    for kind, book in ((0, 'sa'), (1, 'rm')):
        for r in load('sa/'):
            for s in r['s']:
                yield book, r['n'], ' '.join(t for k, t in s if k == kind)
    for r in load('biur/'):
        yield 'biur', r['n'], ' '.join([r['t']] + [t for t, *_ in r.get('r', [])] + [' '.join(map(str, d)) for d in r.get('d', [])])
    for r in load('biur/'):
        for _, who, title, text, *_ in r.get('p', []):
            yield 'now', r['n'], ' '.join(({'yy': 'ילקוט יוסף', 'ci': 'חזון איש'}[who], title, text))
    for b, sub in (('mb', 'mb/'), ('bh', 'mb/'), ('kh', 'kh/'), ('ma', 'ah/'), ('tz', 'ah/'), ('ah', 'ah/')):
        for r in load(sub, b if sub != 'kh/' else None):
            for c in r['c']:
                yield b, r['n'], c[1] + ' ' + c[2]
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
        files[shard(key(w))][w] = 0 if len(ids) > n * COMMON else pack(ids)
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
