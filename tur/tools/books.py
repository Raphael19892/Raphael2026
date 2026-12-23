"""Build data/ for the Shulchan Arukh and the later authorities from the files that fetch.py downloads.

    python3 -I books.py [raw directory]

One JSON file per ten simanim and book, one record per line:
  sa/<k>.json   {n, t: heading, s: [[[kind, text], ...], ...], k: {book: [notes on each seif]}}
                kind 0 Mechaber, 1 Rema, 2 neutral gloss; "{7}" marks the word that Mishnah Berurah note 7 is on
  mb bh kh ma tz/<k>.json   {n, c: [[seif, quote, text, number?], ...], p?: [preface], x?: [[heading, text], ...]: an essay}
                              seif from 1; the note's number is its place in the list unless given
  ah/<k>.json   {n, c: [[0, '', text], ...]}   Arukh HaShulchan has its own division into paragraphs
  cloth.json    [siman, seifim, percent of its text that is the Rema's, letters]
  bi/<k>.json   Ben Ish Chai by weekly portion; bi/index.json lists the portions, bi/map.json links simanim to them
"""
import collections, html, json, math, os, re, sys

RAW = sys.argv[1] if len(sys.argv) > 1 else 'raw'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
IX = json.load(open(OUT + '/index.json'))
NAME = {x['n']: x['h'] for x in IX}
N = 697
G = dict(zip('אבגדהוזחטיכלמנסעפצקרשתךםןףץ', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 20, 40, 50, 80, 90]))
num = lambda h: sum(G.get(c, 0) for c in h)
load = lambda k: json.load(open(f'{RAW}/{k}.json'))
let = lambda s: re.sub('[^א-ת]', '', s)


def tidy(s):
    s = re.sub(r'<br\s*/?>', '\n', s)
    s = html.unescape(re.sub(r'<[^>]+>', '', s)).replace('\xa0', ' ')
    # links and table bars left over from wikitext
    s = re.sub(r'\[{1,2}([^\[\]|\n]*)\|([^\[\]|\n]*)\]{1,2}', r'\2', s)
    s = re.sub(r'\[{1,2}(?:רמב"ם|תוספתא|טור|שולחן ערוך|מגן אברהם)[^\[\]|\n]{0,60}\|', '', s)
    s = re.sub(r'(?<=[א-ת])\|(?=[א-ת]\b)', '"', s)
    s = re.sub(r'\[\[|\]\]', '', s) if s.count('[[') != s.count(']]') else re.sub(r'\[\[([^\[\]]*)\]\]', r'\1', s)
    s = s.replace('|', ' ')
    s = re.sub(r'[ \t\r\f\v]+', ' ', s)
    s = re.sub(r' ?\n[\s]*', '\n', s)
    s = re.sub(r' +([:.,;)\]])', r'\1', s)
    s = re.sub(r'([(\[]) +', r'\1', s)
    return s.strip()


def write(name, recs, per=10):
    """recs: the records of one book, or {book: records} for books that share a file."""
    os.makedirs(f'{OUT}/{name}', exist_ok=True)
    rows = lambda x, k: '[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in x[k * per:(k + 1) * per]) + '\n]'
    one = isinstance(recs, list)
    for k in range(math.ceil(len(recs if one else next(iter(recs.values()))) / per)):
        s = rows(recs, k) if one else '{' + ',\n'.join(f'"{b}":{rows(x, k)}' for b, x in recs.items()) + '}'
        open(f'{OUT}/{name}/{k}.json', 'w').write(s + '\n')


# ---------------------------------------------------------------- Shulchan Arukh
# Places where this edition prints a gloss of the Rema as if it were the Mechaber's, or the reverse. Each was found by
# comparing all 4,171 seifim with a second edition; the text itself is not changed, only who it is attributed to.
FIX = {
    (104, 3): ('(אבל יכול לילך למקום אחר כדי שיפול הנחש מרגלו) (הר"י ריש פרק אין עומדין)', '<small>%s</small>'),
    (147, 2): ('[וכן במקומות הנוהגין לקנות הוצאה והכנסה אין הש"ץ יכול למחות כי אין זה שייך לחזנים] [מרדכי סוף מגילה וא"ז', '<small>%s]</small>'),
    (174, 6): ('ולענין יין של הבדלה שלפני המזון', '<small>(%s)</small>'),
    (244, 1): ('ועכו"ם שהכניס צאן של ישראל לדיר שדהו', '<small>(%s)</small>'),
    (298, 5): ('ואין מברכין על אור של ע"א', '<small>%s</small>'),
    (355, 4): ('הגה וכל שכן אם יבשו המים אע"פ שהיו שם עמוקים עשרה (מרדכי)', '<small>%s</small>'),
    (360, 3): ("וכשכותלי קטנה מופלגים ג' טפחים מכותלי אורך הגדולה דאז אוסרת הגדולה על הקטנה", '<small>%s</small>'),
    (402, 1): ('ואם המים מושכי\' אין צריך שום תיקון שאינם קונים שביתה והרי הם כרגלי הממלא', '</small>%s<small>'),
}
MARK = re.compile(r'<i[^>]*?commentator="?(?P<who>[A-Za-z\' ]+)"?[^>]*>\s*(?:</i>)?')
# Small type that takes no side: explanations of words, cross-references and bare sources. The rest is the Rema's.
NEUTRAL = re.compile(r"""^[(\[]*\s*(?:
    פי['׳]|פי\s|פירו?['׳]|פירוש|פירש|פרש"י|פ['׳]\s|ר"ל\s|לשון\sשפשוף|בלע"ז|[^\s()\[\]]+\sבלע"ז
    |ו?ע"ל|ו?עיין|ו?עי?['׳]|עסי['׳]|כמו\sשנתבאר|כדאיתא|וכן\sהוא\s(?:לעיל|לקמן)|וכבר\sנתבאר\sר"ס|ואם\sמזכיר\sשל\sר"ח\sע"ל
    )""", re.X)
SOURCE = re.compile(r"""^[(\[]*\s*(?:בטור|טור|ב"י|מרדכי|רמב"ם|תוספות|תוס['׳]|ר"ן|רש"י|הרא"ש|סמ"ג|ירמיה|כל\sבו)\b[^א-ת]*(?:בשם\s.{2,22})?[)\]:.\s]*$""", re.X)
WORDS = ('קפיל"ה', 'טאסקא', 'אסטיס', 'הנקרא אניגרון', 'מקום שמעבדין', 'דתקיף', 'מיני זרעונים', 'תרגום או ילפת', 'עבדי ישעיה', 'מלמולי זיעה פ', 'מוציא מגופו',
         'חיך מלקוחיו', 'שעל ידי כך מפשפשין', 'בוהקניות', 'גודל הוא האצבע', 'הוא כלי שכובשין', 'מקום שמתכנסים', 'הפטרה י"א', 'ופרשה ציון', 'הפתילה עם', 'דהיינו יין דבש',
         'דהיינו ראשי אצבעותיו', 'ועיין')


def words_between(raw, target):
    """The span of raw (which holds markup) whose plain text equals target."""
    plain, at = '', []
    for m in re.finditer(r'<[^>]+>|.', raw, re.S):
        c = m[0]
        if len(c) > 1:
            continue
        if c.isspace() and plain.endswith(' '):
            continue
        plain += ' ' if c.isspace() else c
        at.append(m.start())
    i = plain.find(target)
    assert i >= 0 and plain.count(target) == 1, (target, plain[:300])
    return at[i], at[i + len(target) - 1] + 1


def seif(raw):
    """-> segments, {commentator: [note numbers]}"""
    segs, refs, depth, kind, buf = [], collections.defaultdict(list), 0, 0, ''

    def flush():
        nonlocal buf
        t = tidy(buf)
        buf = ''
        if not let(t):
            if '{' in t:  # a note mark that stands before the next run
                buf = t
            elif t and segs:
                segs[-1][1] += t
            return
        if kind == 0:
            segs.append([0, t])
            return
        # one small-type run may hold an explanation and then a gloss of the Rema
        for p in re.split(r'(?<=[\s:.])(?=\[?הג"?ה\b)|(?<=^\(פי. כלי חרס ישנים\)) ', t):
            p = p.strip()
            if p:
                q = re.sub(r'\{\d+\}', '', p).lstrip('([ ')
                if SOURCE.match(q):  # belongs to the gloss it follows
                    segs.append([segs[-1][0] or 2 if segs else 2, p])
                else:
                    segs.append([2 if NEUTRAL.match(q) or q.startswith(WORDS) else 1, p])

    for t in re.split(r'(<[^>]+>)', raw):
        if t.startswith('<small'):
            if depth == 0:
                flush()
                kind = 1
            depth += 1
        elif t == '</small>':
            depth -= 1
            if depth == 0:
                flush()
                kind = 0
        elif t.startswith('<i'):
            m = MARK.match(t)
            who = m['who'].strip()
            q = re.search(r'(?:data-label=")([^"]+)"|""([א-ת]+)">', t)
            o = re.search(r'data-or\W*[א-ת]?\W*d?er="(\d+)"', t)
            if who == 'Mishnah Berurah':
                v = num(q[1] or q[2])
                buf += '{%d}' % v
                refs['mb'].append(v)
            elif o:
                refs[who].append(int(o[1]))
        elif not t.startswith('<'):
            buf += t
    flush()
    # merge neighbours of one kind, and let a lone full stop close the text before it
    out = []
    for k, t in segs:
        if out and out[-1][0] == k:
            out[-1][1] += ' ' + t
        else:
            out.append([k, t])
    for s in out:
        s[1] = re.sub(r'(\{\d+\})\s+', r'\1', re.sub(r' {2,}', ' ', s[1]))
        s[1] = re.sub(r'\s+([:.,])', r'\1', s[1]).strip()
    return out, refs


def shulchan_arukh():
    recs, where = [], {}
    for i, raw in enumerate(load('sa_lem')['text']):
        n, title, rows = i + 1, '', []
        for j, x in enumerate(raw):
            m = re.match(r'\s*<b>(.*?)</b>\s*<br>', x, re.S) if j == 0 else None
            if m:
                title, x = tidy(m[1]), x[m.end():]
            if (n, j + 1) in FIX:
                target, wrap = FIX[n, j + 1]
                a, b = words_between(x, target)
                x = x[:a] + wrap % x[a:b] + x[b:]
            segs, refs = seif(x)
            rows.append(segs)
            for who, ns in refs.items():
                for v in ns:
                    where.setdefault((who, n, v), j + 1)
        title = re.sub(r'[.:]?\s*ובו\s+.{1,12}סעיפים?(?: אחד)?\s*:?$', '', title)
        title = re.sub(r'^ובו סעיף אחד:?$', '', re.sub(r'[.:]?\s*ובו סעיף אחד:?$', '', title)).strip(' .:')
        recs.append({'n': n, 't': title, 's': rows})
    return recs, where


def place(where, who, n, count):
    """The seif of every note of a commentary, from the marks in the Shulchan Arukh; an unmarked note follows the one before it."""
    out = [1]
    for v in range(1, count + 1):
        out.append(where.get((who, n, v), out[-1]))
    return out[1:]


# ---------------------------------------------------------------- Mishnah Berurah
def wiki(s):
    s = re.sub(r'<ref[^>]*>.*?</ref>|<ref[^>]*/>', '', s, flags=re.S)
    s = re.sub(r'<קטע[^>]*>|<references\s*/>|</?noinclude>|</?nowiki>|__\w+__', '', s)
    s = re.sub(r'\[\[(?:קטגוריה|קובץ)[^\]]*\]\]', '', s)
    s = re.sub(r'\[\[[^\]|]*\|([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'\[\[([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'\{\{(?:צ|קטן)\|([^{}]*)\}\}', r'\1', s)
    s = re.sub(r'\{\{(?:מקור|ב)\|([^{}|]*)\|?([^{}|]*)\}\}', lambda m: m[1] if 'ת"ג' in m[1] else '(' + (m[2] or m[1]) + ')', s)
    s = re.sub(r'\{\{[^{}]*\}\}', '', s)
    s = re.sub(r"'{2,}", '', s)
    s = re.sub(r'^=+.*?=+\s*$', '', s, flags=re.M)
    s = re.sub(r'^[:*#]+\s*', '', s, flags=re.M)
    return tidy(s)


LABEL = re.compile(r'^[({]([א-ת]{1,4})[)}]\s*')
QUOTE = re.compile(r'^(.{1,90}?)\s*(?:\s[-–—]+|—|–|:\s)\s*(.*)$', re.S)


def quote(t):
    m = QUOTE.match(t)
    return (m[1].strip(' :'), m[2].strip()) if m and '.' not in m[1][:-1] else ('', t)


def by_label(items, n):
    """Notes keyed by the letter printed on them; text before note 1 is a preface, other unlabelled text continues."""
    pre, notes, cur = [], {}, 0
    for lab, q, t in items:
        if not lab:
            if cur:
                notes[cur][1] += '\n' + (q + ' – ' if q else '') + t
            elif let(q + t):
                pre.append((q + ' – ' if q else '') + t)
            continue
        if lab == 2 and not cur and pre:  # note 1 printed without its letter
            notes[1] = list(quote(pre.pop()))
        if lab in notes:
            print('  MB', n, 'letter printed twice', lab, (q or t)[:40])
            lab = cur + 1
        notes[lab], cur = [q, t], lab
    return pre, notes


def mb_sefaria(rows, n):
    items = []
    for x in rows:
        x = tidy(x)
        # a preface may be printed in one paragraph with note 1
        if not items and not LABEL.match(x) and re.search(r'[\s:][({]א[)}]\s', x):
            a, x = re.split(r'(?<=[\s:])(?=[({]א[)}]\s)', x, maxsplit=1)
            items.append((0, '', a.strip()))
        m = LABEL.match(x)
        items.append((num(m[1]), *quote(x[m.end():])) if m else (0, '', x))
    return by_label(items, n)


def mb_wiki(page, n):
    page = re.sub(r"'''\(([א-ת]{1,4})\)\s*(.*?)'''", r'{{משע|מב|\1|\2}}', page)
    parts = re.split(r'\{\{משע\|מב\|([^|}]+)\|([^{}]*)\}\}', page)
    items = [(0, '', wiki(parts[0]))]
    for lab, q, t in zip(parts[1::3], parts[2::3], parts[3::3]):
        q, t = wiki(q).replace('|', ' '), wiki(t)
        m = re.match(r"^((?:וכו['׳]|וגו['׳]|['\":׳״\s])*)\s*[-–—]+\s*(.*)$", t, re.S)
        if m:
            q, t = (q + ' ' + m[1]).strip(), m[2]
        # the next note may stand in the same piece of text, its letter written without the template
        m = re.search(r'\n\(([א-ת]{1,4})\)\s*([^\n]{1,60}?)\s+[-–—]\s+(.*)$', t, re.S)
        rest = [(num(m[1]), m[2], m[3])] if m and num(m[1]) == num(lab) + 1 and m[1] not in parts[1::3] else []
        t = t[:m.start()] if rest else t
        items += [(num(lab), q.strip(' :'), t.strip(' :-–—') if t[:1] in ':-–—' else t)] + rest
    return by_label(items, n)


def mishnah_berurah(where):
    full, w = load('mb_m')['text'][''], load('mbw')
    w = {k.split()[-1]: v for k, v in w.items()}
    recs, src = [], collections.Counter()
    for n in range(1, N + 1):
        rows, essay, page = full[n - 1], [], w.get(NAME[n])
        if n == 36:  # the shapes of the letters, an essay that follows note 15
            rows = rows[:next(i for i, x in enumerate(rows) if let(x) == 'משנתסופרים')]
            page, tail = page.split('==משנת סופרים==\n')
            for h, t in re.findall(r'(?:^=+ *(.*?) *=+$|^(?=.))(.*?)(?=^=|\Z)', tail.strip(), re.S | re.M):
                # the asterisks sent the reader of the printed book to the Biur Halacha
                body = [x for x in wiki(t).replace(' * ', ' ').split('\n') if let(x) and let(x) != let(h)]
                if h and let(body[0]).startswith(let(h)) and len(body) > 1:
                    h = body.pop(0)
                essay += [[h if i == 0 else '', x] for i, x in enumerate(body)]
        pre, notes = mb_sefaria(rows, n)
        if page:
            pre2, found = mb_wiki(page, n)
            for lab in sorted(set(notes) | set(found)):
                a, b = notes.get(lab, ('', '')), found.get(lab, ('', ''))
                if len(let(''.join(b))) > .8 * len(let(''.join(a))) - 10:
                    notes[lab] = b
                    src['wikisource'] += 1
                else:
                    src['sefaria (gap)'] += 1
                    print('  MB', n, lab, 'kept from Sefaria', len(let(''.join(a))), len(let(''.join(b))))
            if len(let(' '.join(pre2))) > .8 * len(let(' '.join(pre))):
                pre = [p for p in pre2 if let(p)]
        else:
            src['sefaria'] += len(notes)
        last = max(notes)
        gaps = [i for i in range(1, last + 1) if i not in notes]
        if gaps:
            print('  MB', n, 'no note', gaps)
        rows = [notes.get(i, ('', '')) for i in range(1, last + 1)]
        r = {'n': n, 'c': [[s, q, t] for s, (q, t) in zip(place(where, 'mb', n, last), rows)]}
        if pre:
            r['p'] = [x for p in pre for x in p.split('\n')]
        if essay:
            r['x'] = essay
        recs.append(r)
    print('MB', dict(src), 'prefaces', [r['n'] for r in recs if 'p' in r])
    return recs


# ---------------------------------------------------------------- commentaries whose notes open with a bold quotation
def bold(x):
    m = re.match(r'\s*<b>(.*?)</b>(.*)$', x, re.S)
    if not m:
        return '', tidy(x)
    return tidy(m[1]).strip(' .:-–'), re.sub(r'^[\s.:\-–]+', '', tidy(m[2]))


def simple(key, who, where):
    T = load(key)['text']
    T = T[''] if isinstance(T, dict) else T
    recs = []
    for n in range(1, N + 1):
        notes = [x if isinstance(x, str) else '<br>'.join(x) for x in (T[n - 1] if n <= len(T) else [])]
        at = place(where, who, n, len(notes))
        recs.append({'n': n, 'c': [[s, *bold(x)] for s, x in zip(at, notes) if let(tidy(x))]})
    return recs


def biur_halacha():
    T = load('bh')['text']
    return [{'n': n, 'c': [[j + 1, *bold(x)] for j, s in enumerate(T[n - 1] if n <= len(T) else []) for x in s if let(x)]} for n in range(1, N + 1)]


def kaf_hachaim(count):
    T, KY = load('kh_m')['text'], load('ky')['text']['Orach Chayim']
    recs = []
    for n in range(1, N + 1):
        out, cur, ptr = [], 1, []
        for i, p in enumerate(T[n - 1], 1):
            if not p:
                continue
            m = re.search(r'Kol Yaakov, Orach Chayim (\d+):(\d+)', p[0])
            if m:
                ptr.append(int(m[2]))
                continue
            x = '<br>'.join(p)
            b = re.match(r"\s*<b>\s*([א-ת\"'׳״]{1,7})\)\s*(.*?)</b>(.*)$", x, re.S)
            q, t = (tidy(b[2]), tidy(b[3])) if b else bold(x)
            s = re.match(r"\s*\[\s*סעי(?:ף|פים)\s+([א-ת\"'׳״]+)[^\]]*\]\s*", q)
            if s:
                v = num(s[1])
                if cur <= v <= count[n - 1]:
                    cur = v
                q = q[s.end():]
            out.append([cur, q.strip(' .'), t, i])
        if ptr:  # tefillin, Torah scroll and megillah writing: the author's separate book, Kol Yaakov
            ky = []
            for i, p in enumerate(KY[n - 1]):
                s = sum(1 for v in ptr if v <= i + 1) or 1
                p = [x for x in p if let(tidy(x)) not in ('ספרקוליעקב', 'אבשםהנעשהונצליח')]
                x = '<br>'.join(p)
                b = re.match(r"\s*<b>\s*(?:[א-ת\"'׳״]{1,7}\)\s*)?(.*?)</b>(.*)$", x, re.S)
                q, t = (tidy(b[1]), tidy(b[2])) if b else ('', tidy(x))
                q = re.sub(r"^\[?סעיף\s+[א-ת\"'׳״]+\]?\s*", '', q)
                if let(q + t):
                    ky.append([min(s, count[n - 1]), q.strip(' .'), t, i + 1])
            out = ky + out
            out.sort(key=lambda c: c[0])
        for i, c in enumerate(out, 1):  # keep the printed number only where it is not the place in the list
            if c[3] == i:
                c.pop()
        recs.append({'n': n, 'c': out, 'ky': 1} if ptr else {'n': n, 'c': out})
    return recs


def arukh_hashulchan():
    T = load('ahs')['text']['Orach Chaim']
    return [{'n': n, 'c': [[0, '', tidy(x)] for x in T[n - 1] if let(x)]} for n in range(1, N + 1)]


# ---------------------------------------------------------------- Ben Ish Chai
HE = {'Bereshit': 'בראשית', 'Noach': 'נח', 'Lech Lecha': 'לך לך', 'Vayera': 'וירא', 'Chayei Sara': 'חיי שרה', 'Toldot': 'תולדות', 'Vayetzei': 'ויצא',
      'Vayishlach': 'וישלח', 'Vayeshev': 'וישב', 'Chanukah': 'חנוכה', 'Miketz': 'מקץ', 'Vayigash': 'ויגש', 'Vayechi': 'ויחי', 'Shemot': 'שמות', 'Vaera': 'וארא',
      'Bo': 'בא', 'Beshalach': 'בשלח', 'Yitro': 'יתרו', 'Mishpatim': 'משפטים', 'Terumah': 'תרומה', 'Tetzaveh': 'תצוה', 'Ki Tisa': 'כי תשא', 'Vayakhel': 'ויקהל',
      'Pekudei': 'פקודי', 'Vayikra': 'ויקרא', 'Tzav': 'צו', 'Shmini': 'שמיני', 'Tazria Metzora': 'תזריע מצורע', 'Tazria': 'תזריע', 'Metzora': 'מצורע',
      'Achrei Mot Kedoshim': 'אחרי מות קדושים', 'Achrei Mot': 'אחרי מות', 'Kedoshim': 'קדושים', 'Emor': 'אמור', 'Behar Bechukotai': 'בהר בחוקותי',
      'Bamidbar': 'במדבר', 'Nasso': 'נשא', "Beha'alotcha": 'בהעלותך', "Sh'lach": 'שלח לך', 'Korach': 'קרח', 'Chukat': 'חקת', 'Balak': 'בלק', 'Pinchas': 'פנחס',
      'Matot': 'מטות', 'Masei': 'מסעי', 'Devarim': 'דברים', 'Vaetchanan': 'ואתחנן', 'Eikev': 'עקב', "Re'eh": 'ראה', 'Shoftim': 'שופטים', 'Ki Teitzei': 'כי תצא',
      'Ki Tavo': 'כי תבוא', 'Nitzavim': 'נצבים', 'Vayeilech': 'וילך', "Ha'Azinu": 'האזינו', "V'Zot HaBerachah": 'וזאת הברכה'}
# how Kaf HaChaim names the portions
ALIAS = {'שלח': 'שלח לך', 'תשא': 'כי תשא', 'תזריע': 'תזריע מצורע', 'מצורע': 'תזריע מצורע', 'תזריע ומצורע': 'תזריע מצורע', 'אחרי': 'אחרי מות קדושים', 'אחרי מות': 'אחרי מות קדושים',
         'קדושים': 'אחרי מות קדושים', 'אחרי וקדושים': 'אחרי מות קדושים', 'בהר': 'בהר בחוקותי', 'בחקותי': 'בהר בחוקותי', 'בחוקותי': 'בהר בחוקותי', 'בהר ובחקותי': 'בהר בחוקותי', 'בהר בחקותי': 'בהר בחוקותי',
         'חוקת': 'חקת', 'פינחס': 'פנחס', 'תבא': 'כי תבוא', 'תבוא': 'כי תבוא', 'כי תבא': 'כי תבוא', 'תצא': 'כי תצא', 'ברכה': 'וזאת הברכה', 'הברכה': 'וזאת הברכה', 'קורח': 'קרח', 'בחקתי': 'בהר בחוקותי',
         'בהעלתך': 'בהעלותך', "בהעלו'": 'בהעלותך', 'לך': 'לך לך', 'ח"ש': 'חיי שרה', "חיי שר'": 'חיי שרה', 'מסעי': 'מסעי', 'נשא': 'נשא'}
W = re.compile("[א-ת][א-ת\"']*[א-ת]")


def bag(s):
    return collections.Counter(w for w in W.findall(s) if len(let(w)) > 2)


def ben_ish_chai(sa, kh, mb):
    """-> portions, their index, {siman: [[portion, passage, seif]]}; seif 0 = matched by topic, not cited by Kaf HaChaim"""
    T = load('bic_m')['text']
    units = []
    for y, key in ((1, 'Halachot 1st Year'), (2, 'Halachot 2nd Year')):
        for p, v in T[key].items():
            items = [[tidy(x) for x in ([s] if isinstance(s, str) else s) if let(x)] for s in v.get('', [])]
            units.append({'y': y, 'p': HE[p], 'i': [tidy(x) for x in v.get('Introduction', []) if let(x)], 's': items})
    by = collections.defaultdict(list)
    for u, x in enumerate(units):
        by[x['p']].append(u)
    # the double portions are one unit in the first year and two in the second
    for a, parts in (('תזריע מצורע', ('תזריע', 'מצורע')), ('אחרי מות קדושים', ('אחרי מות', 'קדושים'))):
        for p in parts:
            by[p] += [u for u in by[a] if u not in by[p]]
    by['וישב'] += by['חנוכה']  # Kaf HaChaim names the laws of Chanukah by the portion they were taught on
    df = collections.Counter()
    text = {n: ' '.join(re.sub(r'\{\d+\}', '', t) for s in r['s'] for _, t in s) for n, r in ((r['n'], r) for r in sa)}
    for t in text.values():
        df.update(set(bag(t)))
    for u in units:
        for s in u['s']:
            df.update(set(bag(' '.join(s))))
    idf = lambda w: math.log(4000 / (1 + df[w]))

    def sim(a, b):
        return sum(min(a[w], b[w], 2) * idf(w) for w in a if w in b) / (12 + math.sqrt(sum(a.values()) * sum(b.values())) ** .5)

    names = sorted(set(by) | set(ALIAS), key=len, reverse=True)
    cite = re.compile(r'''(?:בן\s?א"ח|בא"ח|בן איש חי|ב"א\s?ח)(?:\s*\([^)]{0,8}\))?(?:\s*בה['׳]?|\s*ה['׳]|\s*הל['׳])?\s*(?:\(?ש(?:נה)?[\s"]*(?P<y>[אב])['׳]?\)?)?\s*(?:(?P<sham>שם)|פ(?:רשת|['׳])\s*(?P<p>''' + '|'.join(map(re.escape, names)) + r'''))?(?P<rest>[^.:]{0,40})''')
    letter = re.compile(r'''^\s*[,(]?\s*(?:\(?ש(?:נה)?[\s"]*(?P<y>[אב])['׳]?\)?\s*)?(?:או['׳]|אות)\s+(?P<l>[א-ת]{1,2}(?:["'׳״][א-ת]?)?|יו"ד)''')
    links, stat = collections.defaultdict(dict), collections.Counter()
    for r in kh:
        n, last = r['n'], None
        for s, q, t, *_ in r['c']:
            for m in cite.finditer(q + ' ' + t):
                stat['cited'] += 1
                L = letter.match(m['rest'])
                year = m['y'] or (L and L['y'])
                if m['p']:
                    p = ALIAS.get(m['p'], m['p']) if m['p'] not in by else m['p']
                    cand, l = [u for u in by[p] if not year or units[u]['y'] == num(year)], None
                    last = [cand, None]
                elif m['sham'] and last:
                    cand, l = last
                else:
                    stat['no portion'] += 1
                    continue
                if L:
                    l = 10 if L['l'].startswith('יו"') else num(L['l'])
                if not l:
                    stat['no letter'] += 1
                    continue
                last = [cand, l]
                ctx = bag(q + ' ' + t[max(0, m.start() - len(q) - 700):m.end() - len(q) + 300] + ' ' + text[n][:3000])
                best = max(((sim(ctx, bag(' '.join(units[u]['s'][l - 1]))), u) for u in cand if 0 < l <= len(units[u]['s']) and units[u]['s'][l - 1]), default=None)
                if not best or best[0] < 1.2:
                    stat['weak'] += 1
                    continue
                stat['linked'] += 1
                k = (best[1], l)
                if k not in links[n] or links[n][k][0] < best[0]:
                    links[n][k] = (round(best[0], 2), s)
    print('BIC', dict(stat), 'simanim', len(links), 'items', len({k for v in links.values() for k in v}), 'of', sum(bool(s) for u in units for s in u['s']))
    topic = {x['n']: x['topic'] for x in IX}
    for u, x in enumerate(units):
        c = collections.Counter()
        for n, v in links.items():
            for (a, _), (w, _) in v.items():
                if a == u:
                    c[topic[n]] += 1
        x['t'] = [t for t, k in c.most_common(2) if k >= max(2, .3 * sum(c.values()))]
    by_topic(units, links, sa, mb, kh)
    index = [{'y': x['y'], 'p': x['p'], 't': x['t'], 'c': len(x['s'])} for x in units]
    table = {n: sorted(([u, l, s] for (u, l), (w, s) in v.items()), key=lambda z: (z[2] or 99, z[0], z[1])) for n, v in sorted(links.items())}
    return units, index, table


# The simanim that each portion of Ben Ish Chai on Orach Chayim deals with, by its place in the book.
ZONES = {0: '8-24', 1: '8-24', 2: '8-24', 3: '25-45', 4: '25-45', 5: '1-7 46', 6: '1-7 46', 7: '1-7 46 47 238', 8: '1-7 46-57 110 230', 9: '670-685', 10: '46-57 90 93 98 150 154', 11: '5 46-57 98', 12: '50-57 68 124',
         13: '58-88', 14: '58-88', 15: '58-88', 16: '89-127', 17: '89-127', 18: '89-127', 19: '5 6 89-132', 20: '98-134 685-697', 21: '25 128-156 237', 22: '89 232-239', 23: '231-241', 24: '89 90 131 135 150-156', 25: '429-493',
         26: '4 157-165', 27: '157-168', 28: '4 157-168', 29: '157-183', 30: '166-184 249 291', 31: '46 47 426 489-529', 32: '169-215', 33: '166-215', 34: '166-215', 35: '182-215', 36: '180-215', 37: '202-216', 38: '166-216', 39: '202-216',
         40: '202-216', 41: '1 426 549-580', 42: '216-231', 43: '216-231', 44: '216-231', 48: '581-610', 49: '602-624', 50: '624-669', 51: '624-669', 52: '242-292', 53: '242-300', 54: '132 242-292', 55: '56 57 242-300', 56: '134-149 242-300',
         57: '4 134-149 260-300', 58: '291-300', 59: '1 242-260 301-344', 61: '90 279 301-344', 62: '279 301-344', 63: '13-16 300-344', 64: '301-344', 65: '301-344', 66: '252-260 301-344', 67: '301-344', 68: '301-344', 69: '301-344', 70: '242-344',
         71: '301-344', 72: '301-344', 73: '301-344', 74: '301-344', 75: '25 31 417-428 530-548'}


def by_topic(units, links, sa, mb, kh):
    """More passages, matched by their wording to a seif among the simanim that their portion deals with. Accepted when no other siman
    is near it, the less so the more the passages beside it point to the same place. On 392 passages that Kaf HaChaim cites and that
    pass this test, the siman is right in 94 of a hundred. biur/bi.txt adds passages by hand, and takes away the wrong ones."""
    def words(t):
        for w in W.findall(re.sub(r'\{\d+\}', '', t)):
            w = re.sub('["\']', '', w)
            if len(w) > 2:
                yield w
                if len(w) > 3 and w[0] in 'והבלמשכד':
                    yield w[1:]
    zone = {u: {n for r in z.split() for a, _, b in [r.partition('-')] for n in range(int(a), int(b or a) + 1)} for u, z in ZONES.items()}
    docs = collections.defaultdict(collections.Counter)
    for r in sa:
        for s, x in enumerate(r['s'], 1):
            for w in words(' '.join(t for _, t in x)):
                docs[r['n'], s][w] += 3
    for b in (mb, kh):
        for r in b:
            for s, q, t, *_ in r['c']:
                if s:
                    docs[r['n'], s].update(words(q + ' ' + t))
    inside = set().union(*zone.values())
    docs = {k: d for k, d in docs.items() if k[0] in inside}
    df = collections.Counter(w for d in docs.values() for w in d)
    weigh = lambda d: {w: (1 + math.log(1 + v)) * math.log(len(docs) / df[w]) for w, v in d.items() if w in df}
    norm = lambda v: math.sqrt(sum(x * x for x in v.values())) or 1
    inv = collections.defaultdict(list)
    for k, d in docs.items():
        v = weigh(d)
        q = norm(v) ** .75
        for w, x in v.items():
            inv[w].append((k, x / q))
    known = {(u, l): n for n, v in links.items() for (u, l), (_, s) in v.items() if s}
    top = {}
    for u, z in zone.items():
        for l, p in enumerate(units[u]['s'], 1):
            score = collections.Counter()
            for w, a in weigh(collections.Counter(words(' '.join(p)))).items():
                for (n, s), b in inv[w]:
                    if n in z:
                        score[n, s] += a * b
            if score:
                (n, _), a = score.most_common(1)[0]
                top[u, l] = n, 1 - max((b for (m, _), b in score.items() if m != n), default=0) / a
    new = 0
    for (u, l), (n, margin) in sorted(top.items()):
        near = sum(1 for k in (l - 2, l - 1, l + 1, l + 2) if abs(known.get((u, k), top.get((u, k), (0,))[0]) - n) < 2)
        if (u, l) not in known and (margin >= .6 or margin >= .3 and near or margin >= .15 and near > 2):
            links[n][u, l] = margin, 0
            new += 1
    for line in open(os.path.join(OUT, '..', 'biur', 'bi.txt')):
        if line[0] == '#' or not line.strip():
            continue
        at, _, to = line.strip().partition(' = ')
        u, l = map(int, at.split('-'))
        for v in links.values():
            if v.get((u, l), (0, 1))[1] == 0:
                del v[u, l]
        for n in to.split():
            links[int(n)].setdefault((u, l), (1, 0))
    print('BIC by topic', new)


def main():
    sa, where = shulchan_arukh()
    count = [len(r['s']) for r in sa]
    books = {'mb': mishnah_berurah(where), 'bh': biur_halacha(), 'kh': kaf_hachaim(count),
             'ma': simple('ma', 'Magen Avraham', where), 'tz': simple('taz', 'Turei Zahav', where), 'ah': arukh_hashulchan()}
    # one version of the site may hold 512 files at most, so the shorter books share files
    write('kh', books['kh'])
    write('mb', {k: books[k] for k in ('mb', 'bh')})
    write('ah', {k: books[k] for k in ('ah', 'ma', 'tz')})
    cloth = []
    for i, r in enumerate(sa):
        # how many notes each book has on each seif, and how much of the siman is the Rema's
        r['k'] = {k: [sum(1 for c in books[k][i]['c'] if c[0] == j) for j in range(1, count[i] + 1)] for k in ('mb', 'bh', 'kh', 'ma', 'tz')}
        size = [sum(len(let(t)) for s in r['s'] for kind, t in s if kind == k) for k in (0, 1)]
        cloth.append([r['n'], count[i], round(100 * size[1] / sum(size)), sum(size)])
    write('sa', sa)
    open(OUT + '/cloth.json', 'w').write('[\n' + ',\n'.join(map(json.dumps, cloth)) + '\n]\n')
    units, index, table = ben_ish_chai(sa, books['kh'], books['mb'])
    write('bi', units, 5)
    json.dump(index, open(OUT + '/bi/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(table, open(OUT + '/bi/map.json', 'w'), separators=(',', ':'))
    for d in ('sa', 'mb', 'kh', 'ah', 'bi'):
        fs = [os.path.getsize(f'{OUT}/{d}/{f}') for f in os.listdir(f'{OUT}/{d}')]
        print(d, len(fs), 'files', round(sum(fs) / 1e6, 1), 'MB, largest', round(max(fs) / 1e3), 'KB')


if __name__ == '__main__':
    main()
