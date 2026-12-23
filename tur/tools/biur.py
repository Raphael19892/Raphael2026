"""Explanations for every siman, from the plain text in biur/ to data/biur/<hundred>.json, data/diffs.json, data/daily.json, data/now.json and the titles in data/index.json.
In biur/kol/:

    #31 title
    summary, one or more lines
    - rule (seif)
    = subject (seif) | Sephardim | Ashkenazim
    ? question (seif) | the Mechaber's words | the Rema's words | practice today      words quoted exactly

Everything that can be compared with the Shulchan Arukh is compared.
Rulings of our own time are in biur/poskim.txt, the pages of Yalkut Yosef by siman in biur/yalkut.txt, the places in the Chazon Ish in biur/chazon.txt.
    python3 -I biur.py [--draft]"""
import collections, glob, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
D = HERE + '/../data/'
IX = {x['n']: x for x in json.load(open(D + 'index.json'))}
SA = {}
for k in range(70):
    for r in json.load(open(f'{D}sa/{k}.json')):
        SA[r['n']] = r
bad = []


def err(n, *a):
    bad.append(n)
    print('!', n, *a)


def nice(s):
    s = re.sub(r'(?<=[א-ת])"(?=[א-ת])', '״', s.strip())
    return re.sub(r"(?<=[א-ת])'", '׳', s)


def flat(s):
    return re.sub(r'\s+', ' ', re.sub(r'\{\d+\}', '', s)).strip()


def said(n, s, kind):
    return flat(' '.join(t for k, t in SA[n]['s'][s - 1] if k == kind))


def cut(n, line):
    """'text (3)' -> text, 3; a rule may name several seifim: 'text (3) (5)' -> text, 3, 5"""
    m = re.fullmatch(r'(.*?)((?:\s*\(\d+\))+)', line.strip())
    if not m:
        err(n, 'no seif:', line[:60])
        return nice(line), 0
    at = [int(x) for x in re.findall(r'\d+', m[2])]
    if at != sorted(set(at)) or not 1 <= at[0] <= at[-1] <= len(SA[n]['s']):
        err(n, f'seif {at} of {len(SA[n]["s"])}:', line[:60])
    return nice(m[1]), *at


def lines(name):
    return [x.rstrip('\n') for x in open(f'{HERE}/../biur/{name}.txt') if x.strip() and x[0] != '#']


# The sites whose pages were opened and read, and the name each is shown under.
SITES = {'yalkut.info': 'ילקוט יוסף', 'hebrewbooks.org': 'ספר חזון איש', 'ph.yhb.org.il': 'פניני הלכה', 'etzion.org.il': 'ישיבת הר עציון',
         'he.wikipedia.org': 'ויקיפדיה', 'hidabroot.org': 'הידברות', 'kikar.co.il': 'כיכר השבת'}


def poskim():
    """Rulings of our own time: [siman, seif, book, title, text, page, whose page], and the pages of Yalkut Yosef for each siman, its own or its topic's: [address on the site, name of the page]."""
    site, rows, page = 'https://www.yalkut.info/', [], {}
    for line in lines('poskim'):
        at, who, url, *more = line.split(' | ')
        n, s = map(int, at.split(':'))
        if who == 'יי':
            more, url = ['ילקוט יוסף'] + more, f'{site}{url}/'
        if len(more) != 3 or who not in ('יי', 'חא') or not url.startswith('https://') or not 1 <= s <= len(SA[n]['s']):
            err(n, 'ruling:', line[:80])
            continue
        whose, title, text = map(nice, more)
        if SITES.get(url.split('/')[2].removeprefix('www.'), '?') not in whose:
            err(n, 'source:', whose, url[:80])
        for t, most in ((title, 44), (text, 300)):
            if len(t) > most or re.search(r'  |[a-zA-Z—|]| [.,:?]|\.\.', t):
                err(n, 'text:', len(t), t[:80])
        rows.append([n, s, {'יי': 'yy', 'חא': 'ci'}[who], title, text, url, whose])
    for line in lines('yalkut'):
        at, path, *name = line.split(' | ')
        for part in at.split(','):
            a, _, b = part.partition('-')
            for n in range(int(a), int(b or a) + 1):
                if name:  # a page of its own; until one comes, the siman has the page of its topic
                    page[n] = [x for x in page.get(n, []) if x[1]] + [[path, nice(name[0])]]
                elif n not in page:
                    page[n] = [[path, '']]
    return rows, page


def chazon():
    """Where the Chazon Ish deals with each siman, by the index of his book: [his siman, its topic in our words]."""
    at = {}
    for line in lines('chazon'):
        p = line.split(' | ')
        if len(p) != 3 or not p[1].isdigit() or not 1 <= int(p[1]) <= 156 or len(p[2]) > 90 or re.search(r'  |[a-zA-Z—|]| [.,:?]|\.', p[2]):
            err(0, 'chazon:', line[:90])
            continue
        for n in p[0].split(','):
            at.setdefault(int(n.strip('+')), []).append([int(p[1]), nice(p[2])])
    return {n: sorted(x, key=lambda y: y[0]) for n, x in at.items()}


def main():
    out, diffs, daily, seen = {}, [], [], collections.Counter()
    for f in sorted(glob.glob(HERE + '/../biur/kol/*.txt')):
        n = None
        for line in open(f):
            line = line.rstrip()
            if not line:
                continue
            if line[0] == '#':
                m = re.fullmatch(r'#(\d+) (.+)', line)
                n = int(m[1])
                seen[n] += 1
                IX[n]['title'] = nice(m[2])
                if len(m[2]) > 48:
                    err(n, 'long title')
                out[n] = {'n': n, 't': '', 'r': [], 'd': []}
                continue
            r = out[n]
            if line[:2] == '- ':
                r['r'].append(cut(n, line[2:]))
            elif line[:2] == '= ':
                p = [x.strip() for x in line[2:].split(' | ')]
                if len(p) != 3:
                    err(n, 'parts', len(p), line[:60])
                    continue
                t, s = cut(n, p[0])
                if s and not said(n, s, 1) and 'הרמ״א' in nice(p[2]):
                    err(n, f'the Rema is silent in seif {s}:', t)
                r['d'].append([t, s, nice(p[1]), nice(p[2])])
            elif line[:2] == '? ':
                p = [x.strip() for x in line[2:].split(' | ')]
                if len(p) != 4:
                    err(n, 'parts', len(p), line[:60])
                    continue
                q, s = cut(n, p[0])
                for kind, w in ((0, p[1]), (1, p[2])):
                    if flat(w) not in said(n, s, kind):
                        err(n, f'not in seif {s}, {"Rema" if kind else "Mechaber"}:', w[:80])
                daily.append({'n': n, 's': s, 'q': q, 'm': p[1], 'r': p[2], 'now': nice(p[3])})
            else:
                r['t'] = (r['t'] + ' ' + nice(line)).strip()
    for n, r in sorted(out.items()):
        if seen[n] > 1:
            err(n, 'twice')
        if not 40 <= len(r['t']) <= 620:
            err(n, 'summary', len(r['t']))
        for t in [r['t']] + [x[0] for x in r['r']] + [y for x in r['d'] for y in (x[0], x[2], x[3])]:
            if re.search(r'  |[a-zA-Z]|\(\d+\)|[—|]| [.,:?]|\.\.', t) or t.count('״') % 2 and re.search(r'(^|\s)״', t) and not re.search('[א-ת]״[א-ת]', t):
                err(n, 'text:', t[:90])
        for t in [x[0] for x in r['r']]:
            if len(t) > 260:
                err(n, 'long rule', len(t), t[:50])
        for x in r['d']:
            diffs.append([n, x[1], x[0], x[2], x[3]])
        for k in ('r', 'd'):
            if not r[k]:
                del r[k]
    now, page = poskim()
    for n, *row in now:
        out[n].setdefault('p', []).append(row)
    at = chazon()
    for k, x in (('y', page), ('c', at)):
        for n in x:
            out[n][k] = x[n]
    missing = [n for n in IX if n not in out]
    if missing and '--draft' not in sys.argv:
        err(0, 'missing', missing)
    os.makedirs(D + 'biur', exist_ok=True)
    for k in range(7):
        rows = [json.dumps(out[n], ensure_ascii=False, separators=(',', ':')) for n in range(k * 100 + 1, k * 100 + 101) if n in out]
        open(f'{D}biur/{k}.json', 'w').write('[\n' + ',\n'.join(rows) + '\n]\n')
    for name, x in (('diffs', diffs), ('daily', daily), ('now', now), ('index', list(IX.values()))):
        open(f'{D}{name}.json', 'w').write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in x) + '\n]\n')
    print({'simanim': len(out), 'missing': len(missing), 'rules': sum(len(r.get('r', [])) for r in out.values()), 'differences': len(diffs), 'questions': len(daily),
           'rulings': len(now), 'pages': len(page), 'chazon': len(at),
           'letters': sum(len(json.dumps(r, ensure_ascii=False)) for r in out.values()), 'bad': len(bad)})
    sys.exit(bool(bad))


if __name__ == '__main__':
    main()
