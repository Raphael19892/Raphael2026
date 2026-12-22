// A seed goes in, an animal comes out: its body, its skin, its character, its name and what is known about it.
// The seed is made of the way a finger held the egg, so the same animal does not come twice.
export const JOINTS = 22;
export function random(seed) {                           // sfc32 over a hashed string
  let h = 1779033703 ^ seed.length; for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  const next = () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^= h >>> 16) >>> 0; }; let a = next(), b = next(), c = next(), d = next();
  const r = () => { a |= 0; b |= 0; c |= 0; d |= 0; const t = (a + b | 0) + d | 0; d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = c << 21 | c >>> 11; c = c + t | 0; return (t >>> 0) / 4294967296; }; for (let i = 0; i < 12; i++) r();
  return Object.assign(r, { in: (lo, hi) => lo + (hi - lo) * r(), int: (lo, hi) => Math.floor(lo + (hi - lo + 1) * r()), yes: p => r() < p, of: list => list[Math.floor(r() * list.length)], weigh: o => { const k = Object.keys(o); let t = r() * k.reduce((s, x) => s + o[x], 0); for (const x of k) if ((t -= o[x]) < 0) return x; return k[0]; } });
}

/* ---------- colour ---------- */
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
export const hex = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255));
export const css = c => `rgb(${c.map(v => Math.round(gam(Math.max(0, Math.min(1, v))) * 255)).join(',')})`;
export function oklch(L, C, H) {                         // to linear light, giving up chroma until it fits
  const h = H * Math.PI / 180; for (; ; C *= .94) { const a = C * Math.cos(h), b = C * Math.sin(h), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3, c = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; if (C < .004 || c.every(v => v > -.002 && v < 1.002)) return c.map(v => Math.max(0, Math.min(1, v))); }
}
// Sands that exist: coral, volcanic glass, olivine, garnet, gypsum at dusk, iron.
export const SANDS = [
  { id: 'coral', hue: 22, sand: '#e8b4a6', alt: '#d99a92', sun: '#ffeed6', amb: '#9a7bb0', glint: '#ffffff', deep: '#4a1d3a', ink: '#421733' },
  { id: 'garnet', hue: 320, sand: '#b592c0', alt: '#9874aa', sun: '#ffe6cf', amb: '#6a63b8', glint: '#ffd9f4', deep: '#2a1946', ink: '#190b2f' },
  { id: 'olivine', hue: 118, sand: '#b3bd85', alt: '#93a26a', sun: '#fff3cf', amb: '#5c8f98', glint: '#f6ffd8', deep: '#183430', ink: '#122c29' },
  { id: 'gypsum', hue: 255, sand: '#d5dcec', alt: '#bcc8e2', sun: '#ffe1c4', amb: '#7f90d8', glint: '#ffffff', deep: '#232f62', ink: '#1c2856' },
  { id: 'iron', hue: 42, sand: '#d08a62', alt: '#b96e4d', sun: '#ffe6bd', amb: '#8a5c94', glint: '#ffe9c4', deep: '#42152c', ink: '#260718' },
  { id: 'volcanic', hue: 275, sand: '#5c5c6d', alt: '#474757', sun: '#ffe3c6', amb: '#5463b0', glint: '#cfe0ff', deep: '#12142a', ink: '#ffffff' },
];

/* ---------- bodies ---------- */
const PLANS = {
  runner: { flat: .76, L: [170, 235], R: [17, 24], shape: [[0, .62], [.05, .92], [.11, .95], [.2, .6], [.34, 1], [.48, .95], [.6, .74], [.72, .4], [.86, .2], [1, .05]], bend: .2, legs: [2, 2, 2, 3], from: .3, to: .6, leg: [40, 60], thick: [5, 7.5], clear: 7, speed: 92, sway: .3 },
  clicker: { flat: .72, L: [112, 150], R: [25, 35], shape: [[0, .34], [.08, .52], [.17, .5], [.22, .34], [.33, .74], [.43, .5], [.5, .52], [.64, 1], [.8, .96], [.94, .5], [1, .16]], bend: .1, legs: [3, 3, 4], from: .24, to: .5, leg: [58, 86], thick: [3.2, 5], clear: 15, speed: 104, sway: .08 },
  walker: { flat: .84, L: [185, 275], R: [15, 23], shape: [[0, .72], [.04, .98], [.1, 1.04], [.16, .9], [.3, 1], [.7, .98], [.88, .8], [1, .42]], bend: .22, legs: [6, 7, 8, 9], from: .16, to: .9, leg: [19, 29], thick: [4, 6], clear: 7, speed: 62, sway: .12, seg: [8, 14] },
  glider: { flat: .5, L: [145, 205], R: [15, 22], shape: [[0, .5], [.06, .86], [.16, 1], [.4, 1], [.62, .8], [.8, .42], [1, .1]], bend: .16, legs: [0], leg: [0, 0], thick: [0, 0], clear: 3, speed: 84, sway: .12, fin: [24, 46] },
  puff: { flat: .82, L: [70, 98], R: [34, 48], shape: [[0, .5], [.1, .74], [.28, .98], [.5, 1.02], [.74, .92], [.92, .6], [1, .34]], bend: .09, legs: [2, 2, 3], from: .26, to: .76, leg: [36, 50], thick: [7, 10], clear: 6, speed: 66, sway: .05 },
  slider: { flat: .86, L: [235, 305], R: [11, 16], shape: [[0, .7], [.025, 1.2], [.06, 1.3], [.11, .8], [.2, .86], [.45, 1], [.75, .74], [1, .06]], bend: .3, legs: [0, 0, 0, 1], from: .18, to: .18, leg: [22, 30], thick: [4, 5], clear: 1, speed: 88, sway: .95 },
};
const curve = (pts, x) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], t = Math.max(0, Math.min(1, (x - x0) / (x1 - x0))); return y0 + (y1 - y0) * t * t * (3 - 2 * t); };

// Names. The one an animal gets is the first of its own shuffled list that nobody else on your beach is using.
const NICK = {
  runner: 'רשרוש זגזוג נצנוץ קשקש זנזון פזיזי חמקמק טולי לטלט זריזון צפצוף הבהוב דילוג פרפור קפצוץ זינוק מצמוץ שפריץ נענע רצרץ חפיפי גחלילי סחרחר לולי צלצול פתאומי זיקוק דגדוג מהרמהר'.split(' '),
  clicker: 'תקתוק נקשוש זמזום פצפון טיקטק קרקוש פשפוש נוקי גבגב שריקי פצפוץ קפקף קיפי טוקטוק נקרון חרצוץ קליקלק דקדוק צרצור מקושקש גרגיר מחוגי כפתור קסטניט טיפטיפ בורגי קוצצי מהדק'.split(' '),
  walker: 'טפטוף פספוס דרדור שרשור מנומנם תופפי פסיעון לחלוח קומקום בוטנוש אקורדיון פסנתרון צעדוני שטיחון מסרקי ספירלי קטרון גרביים מצעד לוליין טיולון סנדלר סולם דשדוש שקשוק צעצוע טופטופ קילומטר עדר'.split(' '),
  glider: 'רפרוף ליטוף פרפרון גלגלון שמשון נפנוף וילון רחרוח משימשי שוליקו צעיף מניפון עלעול דפדוף שמיכי מטריון סדינון מפרשי ריחוף חלומון כנפוף מרצדי שושני קפלולי גזוז פפיון כרבולי טוטו מרפרף'.split(' '),
  puff: 'תלתול גרגור פומפון פלומי גוגומי עגלגל מופי כדרור נמנום צמרירי קציפי כריתון גולגול בולבול פונפון עננון מוקי צמרון כדורי פטפוט מתולתל פקעון פרוותי נחרן גומבוץ חיבוקי מברשון סבוך'.split(' '),
  slider: 'לחשוש פתלתול סלסול חלקלק אטריה שרוכי סרטון פיתוקי לולאון מתמתח חבלול סיבוב פקפוק נחשוש זרזיף סרפנטין קפיץ צינורי שבלולי נדנוד גומיקו עיקול פסיק מחרוזון חוטי פלונטר סליל ערסלי תיל'.split(' '),
}, NTH = ['', ' השני', ' השלישי', ' הרביעי', ' החמישי', ' השישי', ' השביעי', ' השמיני', ' התשיעי'];
const KIND = { runner: 'זנבתן', clicker: 'נקשן', walker: 'רברגל', glider: 'גלשן', puff: 'כדורון', slider: 'פתילון' };
const SKIN = [['חד־קו', 'unilineatus'], ['מפוספס', 'striatus'], ['ארוך־פסים', 'longifasciatus'], ['מנומר', 'maculatus'], ['עגול־עיניים', 'ocellatus'], ['מרושת', 'reticulatus'], ['מנוקד', 'punctatus'], ['חיצני', 'sagittatus']];
export const QUIRKS = {
  backwards: 'הולך על קווים מהסוף להתחלה.', thinker: 'עוצר באמצע הדרך כדי לחשוב. הוא לא אמר על מה.', pouncer: 'קופץ על אצבעות. עוד לא תפס אף אחת.', circles: 'כשטוב לו, הוא רץ במעגלים.',
  peeker: 'ישן בתוך החול ומשאיר עיניים בחוץ.', digger: 'שוחה לפעמים מתחת לחול. לא תמיד ברור למה.', dancer: 'רוקד כשמתופפים לידו שלוש פעמים.', stayer: 'נשאר במקום שבו ראה אצבע, למקרה שתחזור.',
};

// Skin: one colour far from the sand, one that argues with it, and something bright for the eyes.
export function palette(egg, sand) {
  const r = random(egg + '/colour'); let hue; do hue = r.in(0, 360); while (Math.abs((hue - sand.hue + 540) % 360 - 180) < 48);
  const other = hue + r.of([150, 180, 205, 60, -60, 35]), eye = hue + r.of([180, 160, 210, 120]), light = r.yes(.5);
  return { a: oklch(r.in(.56, .76) + (sand.id === 'volcanic' ? .04 : 0), r.in(.12, .2), hue), b: light ? oklch(r.in(.86, .94), r.in(.04, .1), other) : oklch(r.in(.26, .38), r.in(.07, .13), other), c: oklch(r.in(.74, .86), r.in(.14, .2), eye), d: oklch(r.in(.24, .34), r.in(.04, .1), hue + r.in(-30, 30)), e: oklch(.93, .05, hue + 40), hue };
}

export function genes(seed, sandId, nth = 0) {
  const r = random(seed), plan = r.weigh({ runner: 20, clicker: 17, walker: 18, glider: 16, puff: 20, slider: 11 }), P = PLANS[plan], sand = SANDS.find(s => s.id === sandId) || SANDS[0];
  const g = { seed, plan, sand: sand.id, L: r.in(...P.L), R: r.in(...P.R), bend: P.bend, clear: P.clear * r.in(.8, 1.3), speed: P.speed * r.in(.75, 1.3), sway: P.sway, flat: P.flat, seg: P.seg ? r.int(...P.seg) : plan === 'clicker' && r.yes(.5) ? r.int(5, 8) : 0 };
  const lumps = r.in(-.12, .12), nose = r.in(.85, 1.25); g.shape = Array.from({ length: JOINTS }, (_, i) => { const s = i / (JOINTS - 1); return curve(P.shape, s) * (1 + lumps * Math.sin(s * 9)) * (s < .13 ? nose : 1); });
  g.pairs = r.of(P.legs); g.from = P.from; g.to = P.to; g.leg = r.in(...P.leg); g.thick = r.in(...P.thick); g.toes = plan === 'clicker' || plan === 'walker' ? 0 : r.of([0, 3, 3, 4]);
  g.fin = P.fin ? r.in(...P.fin) : 0; g.finWaves = r.in(1.4, 3.2);
  g.fur = r.yes({ runner: .14, clicker: .16, walker: .48, glider: .08, puff: .94, slider: .1 }[plan]) ? r.in(9, plan === 'puff' ? 25 : 15) : 0; g.furWild = r.in(.15, .9);
  g.spikes = !g.fur && r.yes({ runner: .45, clicker: .2, walker: .4, glider: .12, puff: .5, slider: .3 }[plan]) ? r.int(5, 12) : 0; g.spikeLen = r.in(9, 20);
  g.horns = r.yes(.24) ? r.of([1, 2, 2]) : 0; g.hornLen = r.in(14, 30); g.antennae = r.yes({ runner: .1, clicker: .85, walker: .65, glider: .4, puff: .35, slider: .1 }[plan]) ? r.in(26, 64) : 0; g.knob = r.yes(.5) ? r.in(3, 6) : 0;
  g.tail = plan === 'puff' || plan === 'clicker' ? 'none' : r.weigh({ none: 4, tuft: 3, club: 2, fork: 2 }); g.collar = !g.fur && r.yes(plan === 'runner' ? .28 : .07) ? r.int(9, 15) : 0;
  g.eyes = r.weigh({ 1: 12, 2: 58, 3: 11, 4: 12, 6: 7 }) | 0; g.eyeSize = r.in(.36, .52) * (g.eyes === 1 ? 1.45 : g.eyes > 3 ? .72 : 1); g.stalks = r.yes(plan === 'glider' ? .4 : .14) ? r.in(12, 26) : 0; g.pupil = r.of([0, 0, 1, 2, 3, 4]); g.back = g.eyes === 3 && r.yes(.5);

  g.col = palette(seed.split('.')[0], sand); g.socks = r.of(['a', 'b', 'c', 'd']);
  g.skin = r.int(0, 7); g.scale = r.in(.7, 1.35) * (g.skin === 6 ? 7 : g.skin === 1 || g.skin === 7 ? 13 : 16); g.amount = r.in(.36, .62); g.soft = r.of([.03, .05, .16]); g.gloss = r.weigh({ 0: 5, 1: 3, 2: 2 }) | 0; g.sheen = r.yes(.22) ? r.in(.4, 1) : 0; if (g.fur) g.gloss = 0;

  // Character. Every sentence on the label is something the animal really does.
  g.bold = r(); g.sleepy = r(); g.cuddly = r(); g.quirk = r.of(Object.keys(QUIRKS)); g.pitch = r.in(.7, 1.5) * (plan === 'puff' ? .8 : plan === 'clicker' ? 1.35 : 1); g.voice = r.int(0, 3); g.tune = Array.from({ length: r.int(2, 5) }, () => r.of([0, 2, 4, 7, 9, 12]));
  const rn = random(seed + '/name'), names = NICK[plan].map(n => [rn(), n]).sort((a, b) => a[0] - b[0]); g.nick = names[nth % names.length][1] + (NTH[Math.floor(nth / names.length)] ?? ''); g.kind = `${KIND[plan]} ${SKIN[g.skin][0]}`; g.latin = `Nescio ${SKIN[g.skin][1]}`; const L = g.pairs * 2, facts = [QUIRKS[g.quirk]];
  const body = []; if (L > 11) body.push(`יש לו ${L} רגליים, והוא סומך רק על שמונה מהן.`); if (g.plan === 'slider' && L === 2) body.push('יש לו שתי רגליים קטנות. הן לא עוזרות, אבל הוא גאה בהן.'); if (g.eyes === 1) body.push('יש לו עין אחת, והיא רואה הכול.'); if (g.eyes === 3) body.push(g.back ? 'יש לו עין שלישית מאחור, שלא יפתיעו אותו.' : 'יש לו שלוש עיניים. האמצעית שמורה לדברים חשובים.'); if (g.eyes === 4) body.push('יש לו ארבע עיניים, והן לא תמיד מסכימות.'); if (g.eyes === 6) body.push('יש לו שש עיניים, ואף אחת לא מרכיבה משקפיים.'); if (g.stalks) body.push('העיניים שלו על גבעולים, כדי לראות מעבר לעצמו.'); if (g.fin) body.push('אין לו רגליים. הוא מחליק על השוליים של עצמו.'); if (g.fur > 17) body.push('רובו פרווה.'); if (g.horns === 1) body.push('יש לו קרן אחת. הוא לא חד־קרן, ומבקש להדגיש את זה.'); if (g.collar) body.push('הצווארון גדל עליו לבד.'); if (g.tail === 'club') body.push('בקצה הזנב יש לו משקולת, לאיזון.'); if (g.tail === 'fork') body.push('הזנב שלו לא הצליח להחליט.'); if (!body.length) body.push(L ? `${L === 4 ? 'ארבע' : L === 6 ? 'שש' : 'שמונה'} רגליים, וכולן יודעות לאן.` : 'אין לו רגליים. הוא לא שם לב.');
  const mood = []; if (g.bold < .34) mood.push('ביישן. כדאי להתקרב לאט.'); else if (g.bold > .7) mood.push('לא נבהל כמעט משום דבר.'); if (g.sleepy > .68) mood.push('נרדם אחרי כמה שניות של שקט.'); else if (g.sleepy < .2) mood.push('כמעט לא ישן.'); if (g.cuddly > .5 || !mood.length) mood.push('אוהב ליטוף מהראש אל הזנב.');
  facts.push(r.of(body), r.of(mood)); g.facts = facts; return g;
}
