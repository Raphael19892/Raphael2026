"""Explanations for every siman, from the plain text in biur/ to data/biur/<hundred>.json, data/diffs.json, data/daily.json, data/now.json and the titles in data/index.json.
In biur/kol/:

    #31 title
    summary, one or more lines
    - rule (seif)
    = subject (seif) | Sephardim | Ashkenazim
    ? question (seif) | the Mechaber's words | the Rema's words | practice today      words quoted exactly

Everything that can be compared with the Shulchan Arukh is compared.
What the later poskim rule, halacha by halacha, is in biur/psak.txt; see psak() below. The rulings of Yalkut Yosef and the Chazon Ish that it
draws on are in biur/poskim.txt, the pages of Yalkut Yosef by siman in biur/yalkut.txt, the places in the Chazon Ish in biur/chazon.txt.
    python3 -I biur.py [--draft] [--doubt]      --doubt lists the rows that share no word with the note they name
    python3 -I biur.py --part=FILE [--doubt]    only checks a file that is written like psak.txt, and changes nothing"""
import collections, glob, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
D = HERE + '/../data/'
IX = {x['n']: x for x in json.load(open(D + 'index.json'))}
SA = {}
for k in range(70):
    for r in json.load(open(f'{D}sa/{k}.json')):
        SA[r['n']] = r
bad = []
PART = next((a[7:] for a in sys.argv if a.startswith('--part=')), '')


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


# The poskim in biur/psak.txt: how each is written there, the book its notes are in, its key in the page, its side.
WHO = {'שע': ('', 'sa', 's'), 'בא': ('bi', 'bi', 's'), 'כה': ('kh', 'kh', 's'), 'יי': ('', 'yy', 's'),
       'רמ': ('', 'rm', 'a'), 'מב': ('mb', 'mb', 'a'), 'בה': ('mb', 'bh', 'a'), 'עה': ('ah', 'ah', 'a'), 'חא': ('', 'ci', 'a'), 'אמ': ('', 'im', 'a')}
RANK = {k: i for i, (_, k, _) in enumerate(WHO.values())}


def notes(book, key):
    out = {}
    for k in range(70):
        x = json.load(open(f'{D}{book}/{k}.json'))
        for r in x[key] if isinstance(x, dict) else x:
            out[r['n']] = r['c']
    return out


def stems(t):
    """Words without their first letters of use, to see that a row and its note speak of the same thing."""
    return {w[:3] for x in re.findall(r'[א-ת]{3,}', re.sub(r'(?<=[א-ת])["\'״׳](?=[א-ת])', '', t)) for w in (x, x[1:], x[2:]) if len(w) > 2}


def psak(out, rulings):
    """The halachot of each siman with what every posek says on them, from biur/psak.txt:

    #253
    2 title                  a halacha of seif 2
    *·3 title                a halacha made of rule 3 of the siman in biur/kol
    *÷1                      a halacha made of difference 1 of the siman, under its own title; *יי1 and *חא2 the same with a ruling
    שע text                  the Shulchan Arukh; רמ the Rema
    ·4                       rule 4 of the siman as the words of the Shulchan Arukh, or of the Rema when it says so; ·4ר is always the Rema's
    כה38 text                Kaf HaChaim, note 38 of the siman; so also מב Mishnah Berurah, בה Biur Halacha, עה Arukh HaShulchan
    בא55-3 text              Ben Ish Chai, portion 55 letter 3
    יי1                      ruling 1 of the siman in poskim.txt as it is; "יי1 text": the same page, in other words. So also חא
    ÷1                       difference 1 of the siman between the Shulchan Arukh and the Rema: a row for each
    אמ place | page | text   Igrot Moshe, by a page of Peninei Halacha that quotes him. So also חא
    < text                   the difference among the Sephardi poskim; "<=" there is none
    > text                   the difference among the Ashkenazi poskim; ">=" there is none

    Rulings and differences that are not named stand as halachot of their own. -> {siman: [[seif, title, rows, difference s, difference a]]}, a row is [who, text, where, whose]"""
    book = {w: notes(b, k) for w, (b, k, _) in WHO.items() if b and b != 'bi'}
    unit = [x for k in range(20) for x in json.load(open(f'{D}bi/{k}.json'))]
    got, used, n, h, doubt = collections.defaultdict(list), collections.defaultdict(set), None, None, 0

    def text(t, most=300):
        t = nice(t)
        if not 8 <= len(t) <= most or re.search(r'  |[a-zA-Z—|]| [.,:?]|\.\.', t) or not t.endswith('.'):
            err(n, 'row:', len(t), t[:90])
        return t

    def page(at):
        return f'https://ph.yhb.org.il/{at}/' if re.fullmatch(r'(plus/)?\d\d-\d\d-\d\d(-\d\d)?', at) else at

    def own_words(k, t):
        """A side of a rule or a difference that opens with a later posek stands under that posek, not under the Shulchan Arukh"""
        m = re.match('(כף החיים|ה?משנה ברורה|ערוך השולחן|בן איש חי)(?:[:,] | (?=[^ו]))', t)
        return [{'כ': 'kh', 'ה': 'mb', 'מ': 'mb', 'ע': 'ah', 'ב': 'bi'}[t[0]], t[m.end():]] if m else [k, t]

    def rows(line):
        """The rows that a rule, a difference or a ruling of the siman gives, with its seif and its title"""
        m = re.fullmatch(r'(·|÷|יי|חא)(\d+)(ר?)(?: (.+))?', line)
        kind, i, more = m[1], int(m[2]), m[4]
        have = out[n].get('r' if kind == '·' else 'd', []) if kind in '·÷' else rulings.get(n, [])
        if not 1 <= i <= len(have) or kind in WHO and have[i - 1][1] != WHO[kind][1]:
            err(n, 'there is no', line[:60])
            return 1, '', []
        x = have[i - 1]
        if kind == '·':
            rema = re.match('(ל?דברי הרמ״א|הרמ״א( מוסיף| כותב| מביא)?)( ש|[:,] )', x[0])
            if not rema and not m[3] and '--doubt' in sys.argv:
                own, his = (len(stems(x[0]) & stems(' '.join(t for s in x[1:] for k, t in SA[n]['s'][s - 1] if (k == 1) == w))) for w in (False, True))
                if his > own:
                    print('? by the Rema?', n, line, '|', x[0][:90], f'| {own}:{his}')
            return x[1], '', [own_words('rm', x[0][rema.end():]) if rema else own_words('rm' if m[3] else 'sa', x[0])]
        used[n].add(('d' if kind == '÷' else 'p') + m[2])
        if kind == '÷':
            return x[1], x[0], [own_words('sa', re.sub('^המחבר: ', '', x[2])), own_words('rm', re.sub('^הרמ״א: ', '', x[3]))]
        return x[0], x[2], [[x[1], text(more) if more else x[3], x[4], x[5]]]

    for no, line in enumerate(open(PART or f'{HERE}/../biur/psak.txt'), 1):
        line = line.strip()
        if not line or line.startswith('# '):
            continue
        if m := re.fullmatch(r'#(\d+)', line):
            n, h = int(m[1]), None
            if n in got:
                err(n, 'twice in psak.txt')
            got[n] = []
        elif m := re.fullmatch(r'(\d+) (.+)', line):
            s, t = int(m[1]), nice(m[2])
            if not 1 <= s <= len(SA[n]['s']) or len(t) > 48 or t.endswith('.'):
                err(n, 'halacha:', line[:80])
            h = [s, t, [], '', '']
            got[n].append(h)
        elif m := re.fullmatch(r'\*([·÷יח][יא]?\d+ר?)(?: (.+))?', line):
            s, t, R = rows(m[1])
            t = nice(m[2]) if m[2] else t
            if not t or len(t) > 48 or t.endswith('.'):
                err(n, 'halacha:', line[:80])
            h = [s, t, R, '', '']
            got[n].append(h)
        elif line in ('<=', '>='):
            h[3 if line == '<=' else 4] = '='
        elif m := re.fullmatch(r'([<>]) (.+)', line):
            h[3 if m[1] == '<' else 4] = text(m[2])
        elif re.fullmatch(r'[·÷]\d+ר?|(יי|חא)\d+( .+)?', line):
            h[2] += rows(line)[2]
        elif m := re.fullmatch(r'(אמ|חא) ([^|]+) \| (\S+) \| (.+)', line):
            url = page(m[3])
            whose = SITES.get(url.split('/')[2].removeprefix('www.'), '')
            if not whose:
                err(n, 'source:', line[:90])
            h[2].append([WHO[m[1]][1], text(m[4]), url, whose, nice(m[2])])
        elif m := re.fullmatch(r'(שע|רמ) (.+)', line):
            h[2].append([WHO[m[1]][1], text(m[2])])
            if m[1] == 'רמ' and not said(n, h[0], 1):
                err(n, f'the Rema is silent in seif {h[0]}:', line[:60])
        elif m := re.fullmatch(r'בא(\d+)-(\d+) (.+)', line):
            u, l = int(m[1]), int(m[2])
            if u >= len(unit) or not 1 <= l <= len(unit[u]['s']) or not unit[u]['s'][l - 1]:
                err(n, 'Ben Ish Chai:', line[:60])
                continue
            h[2].append(['bi', text(m[3]), f'#bic-{u}-{l}', f"{'שנה ראשונה' if unit[u]['y'] == 1 else 'שנה שנייה'}, {unit[u]['p']}"])
            if '--doubt' in sys.argv and len(stems(m[3] + ' ' + h[1]) & stems(' '.join(unit[u]['s'][l - 1]))) < 2:
                doubt += 1
                print('?', n, h[1], '|', line[:140])
        elif m := re.fullmatch(r'(כה|מב|בה|עה)(\d+) (.+)', line):
            c, i, k = book[m[1]][n], int(m[2]), WHO[m[1]][1]
            if not 1 <= i <= len(c):
                err(n, 'note:', line[:60])
                continue
            s = c[i - 1][0]
            lab = nice(' '.join(re.sub('[.:*]', '', c[i - 1][1]).split()[:4])) if k == 'bh' else c[i - 1][3] if len(c[i - 1]) > 3 else ''  # the letter that is printed, where it is another
            h[2].append([k, text(m[3]), f'#{n}{f"-{s}" if s else ""}-{k}-{i}'] + [lab] * bool(lab))
            if '--doubt' in sys.argv and (len(stems(m[3] + ' ' + h[1]) & stems(c[i - 1][1] + ' ' + c[i - 1][2])) < 2 or s and s != h[0]):
                doubt += 1
                print('?', n, h[0], h[1], '|', line[:120], '| seif', s)
        else:
            err(n, f'psak.txt line {no}:', line[:90])
    hand = sum(map(len, got.values()))
    for n in out:
        for i, (t, s, x, y) in enumerate(out[n].get('d', []), 1):
            if f'd{i}' not in used[n]:
                got[n].append([s, t, [own_words('sa', re.sub('^המחבר: ', '', x)), own_words('rm', re.sub('^הרמ״א: ', '', y))], '', ''])
        for i, (s, who, t, x, url, whose) in enumerate(rulings.get(n, []), 1):
            if f'p{i}' not in used[n]:
                got[n].append([s, t, [[who, x, url, whose]], '', ''])
    split = 0
    for n, H in got.items():
        for h in H:
            for r in [r for r in h[2] if r[0] in ('sa', 'rm') and len(r) == 2]:  # 'the Shulchan Arukh says. Kaf HaChaim: he says' is two rows, unless he has a row of his own there
                first, *more = re.split(r'(?<=[.?!]) (?=(?:כף החיים|ה?משנה ברורה|ערוך השולחן|בן איש חי|הרמ״א)(?:: | (?:בשם|מביא|כותב|מוסיף) ))', r[1])
                r[1] = first
                for t in more:
                    k = {'כ': 'kh', 'ע': 'ah', 'ב': 'bi'}.get(t[0]) or ('rm' if t.startswith('הרמ״א') else 'mb')
                    if any(x[0] == k for x in h[2]) or re.match(r'[^:]+: (ו|או |אבל |כך |גם |רק |אחרי |לפני |כי |אם הם |אפילו |חוץ |ברצועה )|[^:]+: \S+( \S+)?$', t):  # nor words that lean on the sentence before them
                        r[1] += ' ' + t
                    else:
                        h[2].append([k, re.sub('^(כף החיים|ה?משנה ברורה|ערוך השולחן|בן איש חי|הרמ״א):? ', '', t)])
                        split += 1
                        if '--split' in sys.argv:
                            print('split', n, h[1], '|', first[:60], '|', k, t)
            h[2].sort(key=lambda r: RANK[r[0]])
            side = [sum(1 for r in h[2] if next(w[2] for w in WHO.values() if w[1] == r[0]) == x) for x in 'sa']
            if not h[2] or h[3] and side[0] < 2 or h[4] and side[1] < 2:
                err(n, 'rows:', h[1], side)
            for r in h[2]:  # the addresses that repeat are written short
                if len(r) > 2:
                    r[2] = r[2].replace('https://www.yalkut.info/', 'yy:').replace('https://ph.yhb.org.il/', 'ph:')
                if len(r) > 3 and r[0] == 'yy':
                    del r[3:]
        H.sort(key=lambda h: h[0])
    print({'halachot': sum(map(len, got.values())), 'written by hand': hand, 'simanim by hand': sum(1 for n in got if any(len(h[2]) > 2 or h[3] or h[4] for h in got[n])),
           'rows': dict(collections.Counter(r[0] for H in got.values() for h in H for r in h[2])), 'split': split, 'differences among one side': sum(bool(h[3]) + bool(h[4]) for H in got.values() for h in H), **({'to look at': doubt} if doubt else {})})
    return got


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
    said_, page = poskim()
    by = collections.defaultdict(list)
    for n, *row in said_:
        by[n].append(row)
    now, H = [], psak(out, by)
    if PART:
        return print({'bad': len(bad)})
    # a letter of Ben Ish Chai that a ruling names is shown among those of its siman; a fourth number says that it came from here
    M = {int(n): [x for x in L if len(x) < 4] for n, L in json.load(open(D + 'bi/map.json')).items()}
    for n, s, (u, l) in ((n, h[0], map(int, r[2].split('-')[1:])) for n in H for h in H[n] for r in h[2] if r[0] == 'bi'):
        if [u, l] not in [x[:2] for x in M.setdefault(n, [])]:
            M[n].append([u, l, s, 1])
    json.dump({n: sorted(L, key=lambda x: (not x[2], x[2], x[0], x[1])) for n, L in sorted(M.items()) if L}, open(D + 'bi/map.json', 'w'), separators=(',', ':'))
    for n, H in sorted(H.items()):
        out[n]['q'] = H
        for s, t, R, *d in H:  # s, a: the poskim of this side differ among themselves
            apart = ''.join(x for x, y in zip('sa', d) if y and y != '=')
            now.append([n, s, t, ' '.join(dict.fromkeys(r[0] for r in R))] + [apart] * bool(apart))
    at = chazon()
    for k, x in (('y', page), ('c', at)):
        for n in x:
            out[n][k] = x[n]
    for r in out.values():
        r.pop('d', None)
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
           'rulings': len(said_), 'pages': len(page), 'chazon': len(at),
           'letters': sum(len(json.dumps(r, ensure_ascii=False)) for r in out.values()), 'bad': len(bad)})
    sys.exit(bool(bad))


if __name__ == '__main__':
    main()
