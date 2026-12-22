// Everything the page says: the sentence of an apartment, where its other half lives, the book of residents, and who built what.
import { hhmm } from './clock.js';
import { shadeHex, PAINT } from './figure.js';
const N = 1440, el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const mixHex = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const ltr = t => t.replace(/[A-Za-z](?:[\w+#./ -]*[\w+#])?/g, m => `\u2066${m}\u2069`);          // C++ and F# keep their signs on the right side
const minutes = n => n === 1 ? 'דקה' : n === 2 ? 'שתי דקות' : `${n} דקות`;
const soon = n => n < 60 ? `בעוד ${minutes(n)}` : n === 60 ? 'בעוד שעה' : `בעוד שעה ו${n - 60 > 2 ? '-' : ''}${minutes(n - 60)}`;
const time = m => { const s = el('span', 'num', hhmm(m)); s.dir = 'ltr'; return s; };

export class Words {
  constructor(json, met) { this.json = json; this.met = met; this.hours = new Map(); this.loading = new Map(); this.data = null; this.intro = ''; this.asked = {}; }
  // Every request for the same place gets a number. An answer that arrives after a newer request is dropped.
  ask(place) { const n = this.asked[place] = (this.asked[place] || 0) + 1; return () => this.asked[place] === n; }
  hour(h) { if (!this.loading.has(h)) { const p = this.json(`data/hours/${String(h).padStart(2, '0')}.json`).then(list => { list.forEach((r, i) => r && this.hours.set(h * 60 + i, { text: r[0], g: r[1], age: r[2], mood: r[3], wear: r[4], prop: r[5], pair: r[6] })); }); p.catch(() => this.loading.delete(h)); this.loading.set(h, p); } return this.loading.get(h); }
  get(i) { return this.hours.get(i); }
  // floor colours for the painted side of the ramp
  paint(css, h, dark) {
    if (!this.data) return; const f = this.data.floors[h], P = f.palette, set = (k, v) => css.setProperty(k, v); if (dark) { set('--paper', mixHex(P[2], '#101732', .66)); set('--ink', '#fdf2dc'); set('--soft', '#c9c3cf'); set('--line', 'rgba(253,242,220,.22)'); } else { set('--paper', mixHex(P[3], '#fffaf0', .58)); set('--ink', '#26253a'); set('--soft', '#514f67'); set('--line', 'rgba(38,37,58,.20)'); }
    set('--a', dark ? mixHex(P[1], '#101732', .35) : P[1]); set('--b', dark ? mixHex(P[3], '#101732', .5) : P[3]);
  }
  async tell(i, open, dom, now) {
    const mine = this.ask('door'); await this.hour(Math.floor(i / 60)).catch(() => {}); if (!mine()) return false; const r = this.get(i), { story, hint, makers } = dom; hint.replaceChildren(); document.getElementById('door').textContent = `הדירה של ${hhmm(i)}`; makers.hidden = false;
    const F = this.data.floors[Math.floor(i / 60)], R = this.data.rooms[i % 60]; makers.textContent = ltr(F.he ? `את הקיר בנתה ${F.name}, ואת הטפט ציירה ${R.name}` : `את הטפט ציירה ${R.name}`);
    if (!r) { story.style.setProperty('--fs', '23px'); story.textContent = i % 2 ? `הדיירת של ${hhmm(i)} עברה לגור כאן הלילה. את הסיפור שלה היא עוד לא פרקה.` : `הדייר של ${hhmm(i)} עבר לגור כאן הלילה. את הסיפור שלו הוא עוד לא פרק.`; return true; }
    const seen = this.met.has(i), long = r.text.length > 96; story.style.setProperty('--fs', long ? '21px' : '23px');
    if (!open && !seen) { const wait = (i - now + N) % N; story.textContent = 'התריסים סגורים.'; hint.append('הדירה הזאת נפתחת בכל יום ב-', time(i), wait <= 90 ? `, כלומר ${soon(wait)}.` : ', לדקה אחת.'); makers.hidden = true; return true; }
    story.textContent = ltr(r.text); await this.hour(Math.floor(r.pair / 60)).catch(() => {}); if (!mine()) return false; const p = this.get(r.pair), wait = (r.pair - now + N) % N;
    if (this.met.has(r.pair) && p) { const s = el('span', 'pair'); s.append(time(r.pair), ' ' + ltr(p.text)); hint.append(s); }
    else hint.append('החצי השני של הסיפור גר ב-', time(r.pair), wait && wait <= 90 ? `, ${soon(wait)}.` : '.');
    if (!open) hint.prepend('כבר נפגשתם. עכשיו התריסים סגורים. ');
    return true;
  }
  sheet(dlg, title, titleEl, bodyEl) { titleEl.textContent = title; bodyEl.replaceChildren(); if (!dlg.open) dlg.showModal(); bodyEl.scrollTop = 0; }
  async book(dlg, titleEl, bodyEl) {
    this.sheet(dlg, 'ספר הדיירים', titleEl, bodyEl); const mine = this.ask('sheet'), list = this.met.list(), n = list.length;
    bodyEl.append(el('p', '', n ? `פגשתם ${n === 1 ? 'דייר אחד' : n === 2 ? 'שני דיירים' : `${n.toLocaleString('he-IL')} דיירים`} מתוך 1,440. כל חלון שהסתכלתם בו נשאר מואר במגדל.` : 'עוד לא פגשתם אף אחד. כל חלון שתסתכלו בו יירשם כאן, ויישאר מואר במגדל.'));
    const c = el('canvas', 'map'); c.width = 60; c.height = 24; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'מפת המגדל: כל משבצת היא דירה, והמוארות הן אלה שכבר פגשתם'); const g = c.getContext('2d'); for (let i = 0; i < N; i++) { const h = Math.floor(i / 60), f = this.data.floors[h]; g.fillStyle = this.met.has(i) ? '#ffd27a' : mixHex(f.palette[1], '#1b1f3b', .55 + .06 * (i % 2)); g.fillRect(59 - i % 60, 23 - h, 1, 1); } bodyEl.append(c);
    await Promise.all([...new Set(list.map(i => Math.floor(i / 60)))].map(h => this.hour(h).catch(() => {}))); await Promise.all([...new Set(list.map(i => this.get(i)?.pair).filter(v => v !== undefined).map(i => Math.floor(i / 60)))].map(h => this.hour(h).catch(() => {})));
    if (!mine()) return; const seen = new Set(), ul = el('ul', 'pairs'); for (const i of list) { const r = this.get(i); if (!r || seen.has(i)) continue; seen.add(i); seen.add(r.pair); const li = el('li'); for (const j of [i, r.pair]) { const d = el('div', 'half'); d.append(time(j), this.met.has(j) ? el('p', '', ltr(this.get(j)?.text || '')) : el('p', 'miss', 'את החצי הזה עוד לא פגשתם.')); li.append(d); } ul.append(li); } bodyEl.append(ul);
  }
  async makers(dlg, titleEl, bodyEl, i) {
    const h = Math.floor(i / 60), m = i % 60, F = this.data.floors[h], R = this.data.rooms[m]; this.sheet(dlg, 'מי בנה את הדירה', titleEl, bodyEl); const mine = this.ask('sheet');
    bodyEl.append(el('p', '', 'כל קומה במגדל בנויה מתוכנית מחשב בשפה אחרת, מהוותיקה למטה עד הצעירה למעלה. גם לכל דקה בשעה יש שפה, והיא ציירה את הטפט. התוכניות באמת רצו, וזה מה שהן הדפיסו.'));
    const code = await this.json('data/code.json').catch(() => null); if (!mine()) return; const pic = (px, w, cols) => { const c = el('canvas'); c.width = w; c.height = 24; const g = c.getContext('2d'); for (let y = 0; y < 24; y++) for (let x = 0; x < w; x++) { g.fillStyle = cols[px(x, y)]; g.fillRect(x, y, 1, 1); } return c; };
    const ground = mixHex(F.palette[3], PAINT.sand, .3), cols = [ground, mixHex(ground, F.palette[1], .3), mixHex(ground, F.palette[1], .6), F.palette[4]];
    const part = (name, year, he, canvas, src) => { bodyEl.append(el('h3', '', `${ltr(name)}, ${year}`)); const d = el('div', 'maker'); d.append(canvas, el('p', '', ltr(he || ''))); bodyEl.append(d); if (src && src.src) { const det = el('details'), pre = el('pre', '', src.src); pre.tabIndex = 0; pre.lang = 'en'; det.append(el('summary', '', `התוכנית כולה (${ltr(src.file)})`), pre); bodyEl.append(det); } };
    if (F.he) part(F.name, F.year, F.he, pic((x, y) => this.tiles ? this.tiles(h, (59 - m) * 16 - 4 + x, y) : 0, 24, F.palette), code?.floors[h]); part(R.name, R.year, R.he, pic((x, y) => +R.px[y * 24 + x], 24, cols), code?.rooms[m]);
  }
}
