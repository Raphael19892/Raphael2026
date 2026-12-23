"""Integrity checks on what books.py built. python3 -I test_books.py [raw directory]
Without the raw directory only the structure is checked; with it, also that no text was lost."""
import collections, glob, json, os, re, sys

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
RAW = sys.argv[1] if len(sys.argv) > 1 else None
bad = collections.defaultdict(list)
let = lambda s: re.sub('[^א-ת]', '', re.sub(r'<[^>]+>', '', s))


def book(k):
    out = {}
    for f in sorted(glob.glob(f'{D}/{dict(bh="mb", ma="ah", tz="ah").get(k, k)}/[0-9]*.json'), key=lambda f: int(os.path.basename(f)[:-5])):
        x = json.load(open(f))
        for r in x if isinstance(x, list) else x[k]:
            assert (r['n'] - 1) // 10 == int(os.path.basename(f)[:-5]), (k, r['n'], f)
            out[r['n']] = r
    return out


B = {k: book(k) for k in ('sa', 'mb', 'bh', 'kh', 'ma', 'tz', 'ah')}
for k, b in B.items():
    if sorted(b) != list(range(1, 698)):
        bad['simanim missing'].append((k, [n for n in range(1, 698) if n not in b][:9]))
sa = B['sa']
count = {n: len(r['s']) for n, r in sa.items()}
if sum(count.values()) != 4171:
    bad['seifim'].append(sum(count.values()))
RESIDUE = re.compile(r'<|>|https?:|\[\[|\]\]|\{\{|\}\}|&\w+;|data-|\'{3}|\|')
for n, r in sa.items():
    marks = []
    for s in r['s']:
        if not s:
            bad['empty seif'].append(n)
        for kind, t in s:
            if kind not in (0, 1, 2) or not let(t):
                bad['segment'].append((n, kind, t[:40]))
            marks += [int(x) for x in re.findall(r'\{(\d+)\}', t)]
            if RESIDUE.search(re.sub(r'\{\d+\}', '', t)) or '{' in re.sub(r'\{\d+\}', '', t):
                bad['markup in sa'].append((n, t[:60]))
    notes = len(B['mb'][n]['c'])
    if sorted(marks) != list(range(1, notes + 1)):
        miss = [i for i in range(1, notes + 1) if i not in marks]
        bad['mb marks'].append((n, 'notes', notes, 'without a mark', miss[:12], 'extra', [m for m in marks if m > notes][:9], 'twice', [m for m, c in collections.Counter(marks).items() if c > 1][:9]))
    # where the mark is and where the note is filed must agree
    where = {int(x): i + 1 for i, s in enumerate(r['s']) for _, t in s for x in re.findall(r'\{(\d+)\}', t)}
    for i, c in enumerate(B['mb'][n]['c']):
        if where.get(i + 1, c[0]) != c[0]:
            bad['mb seif'].append((n, i + 1, where[i + 1], c[0]))
for k in ('mb', 'bh', 'kh', 'ma', 'tz', 'ah'):
    for n, r in B[k].items():
        last = 0
        for i, (s, q, t, *_) in enumerate(r['c']):
            if k != 'ah' and not 1 <= s <= count[n]:
                bad[k + ' seif range'].append((n, i + 1, s, count[n]))
            if s < last and k in ('bh', 'kh', 'ah'):
                bad[k + ' order'].append((n, i + 1, s, last))
            last = s
            if not let(q + t):
                bad[k + ' empty'].append((n, i + 1))
            t = t.replace('"<>"', '')
            m = RESIDUE.search(q + t)
            if m:
                bad[k + ' markup'].append((n, i + 1, (q + ' ' + t)[max(0, (m.start() if m else 0) - 20):][:60]))
if RAW:
    J = lambda k: json.load(open(f'{RAW}/{k}.json'))
    def flat(x):
        return let(x) if isinstance(x, str) else ''.join(map(flat, x)) if isinstance(x, list) else ''.join(map(flat, x.values()))
    src = J('sa_lem')['text']
    for n, r in sa.items():
        a, b = sum(len(let(x)) for x in src[n - 1]), sum(len(let(t)) for s in r['s'] for _, t in s)
        head = re.match(r'\s*<b>(.*?)</b>\s*<br>', src[n - 1][0], re.S)
        a -= len(let(head[1])) if head else 0
        if a != b:
            bad['sa text lost'].append((n, a, b))
    for k, f, pick in (('mb', 'mb_m', lambda T: T['']), ('bh', 'bh', lambda T: T), ('kh', 'kh_m', lambda T: T), ('ma', 'ma', lambda T: T['']), ('tz', 'taz', lambda T: T), ('ah', 'ahs', lambda T: T['Orach Chaim'])):
        T = pick(J(f)['text']) if not isinstance(J(f)['text'], list) else J(f)['text']
        for n, r in B[k].items():
            a = len(flat(T[n - 1])) if n <= len(T) else 0
            b = sum(len(let(q + t)) for _, q, t, *_ in r['c']) + sum(len(let(''.join(x))) for x in r.get('p', []) + r.get('x', []))
            if b < .93 * a - 40:
                bad[k + ' text lost'].append((n, a, b))
        print(k, 'letters', sum(sum(len(let(q + t)) for _, q, t, *_ in r['c']) for r in B[k].values()))
for k, v in bad.items():
    print(k, len(v), v[:12])
print({'bad': sum(map(len, bad.values()))})
