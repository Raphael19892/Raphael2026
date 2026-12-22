import { today, between, long as longDate, short, mark, remain } from './dates.js';
import { KINDS, kind, title, under, called } from './kinds.js';
import { plan, headline, look as measure, steps } from './plan.js';
import { face, radius } from './roll.js';
import { shelf } from './store.js';
import { google, ics, nudge } from './calendar.js';
import { reader, TROUBLE, GONE } from './photo.js';
import * as form from './form.js';
const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)'), R = 28, CORE = 8;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
let now = today(), first = true; const cards = new Map(), open = new Set(), store = shelf(draw);

// The rolls to choose from
$('kinds').append(...Object.entries(KINDS).map(([k, kd]) => { const li = el('li'), b = el('button', 'row'); b.type = 'button'; b.dataset.k = k; b.id = `k-${k}`; b.append(el('span', 'strip', kd.name)); const r = el('span', 'roll'); r.innerHTML = face(730, 0, 19, 6); b.append(r); b.onclick = () => add(k); li.append(b); return li; }));

// Drawing: each strip is made once and then only changed where something changed
function draw() {
  const held = document.activeElement; now = today(); const items = store.list(), p = plan(items, now), ready = store.state !== 'wait' || items.length > 0, h = headline(p, now), empty = ready && !items.length;
  document.body.dataset.state = ready ? empty ? 'empty' : 'list' : 'wait'; const known = store.state !== 'slow' || items.length;
  if (ready) { const [say, also] = empty && !known ? ['הרשימה עוד לא הגיעה', 'אפשר להוסיף בינתיים. שום דבר ממה ששמור לא יימחק.'] : [h.say, h.also]; set($('say'), say); set($('also'), also); big(h.left, h.hot); } else big(0, false);
  $('new').hidden = empty; $('mine').hidden = !items.length; $('all').hidden = !items.length; $('ics').hidden = !saver; set($('h-add'), empty ? 'לבחור גליל' : 'מה עוד נגמר?');
  const alive = new Set(items.map(it => it.id)); for (const [id, li] of cards) if (!alive.has(id)) { const had = li.contains(document.activeElement), near = li.nextElementSibling || li.previousElementSibling; li.remove(); cards.delete(id); open.delete(id); if (had) (near?.querySelector('.strip') || $('say')).focus(); }
  place($('hot'), p.hot); place($('wait'), p.wait); $('s-hot').hidden = !p.hot.length; $('s-wait').hidden = !p.wait.length; if (items.length) first = false; trouble();
  if (held !== document.activeElement && held !== document.body && held?.isConnected) held.focus({ preventScroll: true });          // it was moved to the other list
}
const set = (e, text) => { if (e.textContent !== text) e.textContent = text; };
function place(ul, list) { list.forEach((x, i) => { let li = cards.get(x.it.id); if (!li) cards.set(x.it.id, li = make(x.it.id, i)); paint(li, x); if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null); }); while (ul.children.length > list.length) ul.lastChild.remove(); }
function make(id, i) {
  const li = el('li', 'item fresh'), row = el('div', 'row'), b = el('button', 'strip'), what = el('span', 'what'), end = el('span', 'end'), more = el('div', 'more'); b.type = 'button'; b.id = `i-${id}`; more.id = `m-${id}`; more.hidden = true; b.setAttribute('aria-controls', more.id);
  what.append(el('b'), el('small')); end.append(el('b'), el('span')); b.append(what, end); row.append(b, el('div', 'roll')); li.append(row, more); b.style.animationDelay = first ? `${Math.min(i, 8) * 45}ms` : '0ms'; b.onclick = () => toggle(id); b.onanimationend = () => li.classList.remove('fresh'); return li;
}
function roll(li, left, lead) { li.style.setProperty('--r', `${radius(left, R, CORE).toFixed(2)}px`); li.querySelector('.roll').innerHTML = face(left, lead, R, CORE); }
function paint(li, x) {
  const { it, left, lead, hot, late } = x, [n, unit] = mark(now, it.e), [name, date] = li.querySelectorAll('.what > *'), [num, small] = li.querySelectorAll('.end > *'), isOpen = open.has(it.id);
  set(name, title(it)); const when = `עד ${short(it.e, now)}`, full = `${under(it) ? `${under(it)}, ` : ''}${when}`; if (date.textContent !== full) date.replaceChildren(full.slice(0, -when.length), el('i', '', when)); set(num, String(n)); set(small, unit); num.parentElement.classList.toggle('n', typeof n === 'number');
  li.classList.toggle('late', late); li.classList.toggle('open', isOpen); li.firstChild.classList.toggle('warn', hot); const size = `${left}/${lead}`; if (li.dataset.size !== size && !li.dataset.busy) { li.dataset.size = size; roll(li, left, lead); }
  const b = li.querySelector('.strip'), more = li.lastChild; b.setAttribute('aria-expanded', String(isOpen)); more.hidden = !isOpen; if (!isOpen) { more.dataset.sig = ''; return; }
  const { s = [], u, ...rest } = it, sig = JSON.stringify([rest, now]); if (more.dataset.sig !== sig) { more.dataset.sig = sig; const was = more.contains(document.activeElement) && document.activeElement.id; more.replaceChildren(...inside(x)); if (was) $(was)?.focus({ preventScroll: true }); }
  more.querySelectorAll('.todo input').forEach(c => { c.checked = s.includes(c.value); });
}
// What is printed on the part that folds down
function inside({ it, start, left, hot, late }) {
  const kd = kind(it), out = [], id = it.id, btn = (name, text, act, cls) => { const b = el('button', cls, text); b.type = 'button'; b.id = `${name}-${id}`; b.onclick = act; return b; };
  out.push(el('p', 'when', `${late ? 'היה בתוקף' : 'בתוקף'} עד ${longDate(it.e)}.${hot ? '' : ` להתחיל לטפל ב־${short(start, now)}.`}`)); if (late && kd.late) out.push(el('p', 'alarm', kd.late));
  const link = (text, href, cls) => { const a = el('a', cls, text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
  const on = nudge(it, now), bell = left > 0 && link(`תזכורת ביומן Google ${between(now, on) === 1 ? 'למחר' : `ל־${short(on, now)}`}`, google(it, now), hot ? '' : 'go'), row = (...all) => { const d = el('div', 'acts'); d.append(...all.filter(Boolean)); return d; }; if (bell && !hot) out.push(row(bell));
  const list = steps(it, now); if (list.length) { const ul = el('ul', 'todo'); ul.append(...list.map(({ key, text }) => { const li = el('li'), l = el('label'), c = el('input'); c.type = 'checkbox'; c.value = key; c.id = `s-${id}-${key}`; c.onchange = () => tick(id, key, c.checked); l.append(c, el('span', '', text)); li.append(l); return li; })); out.push(ul); }
  if (it.t && kd !== KINDS.other) out.push(el('p', 'note', it.t)); if (kd.tip) out.push(el('p', 'tip', kd.tip));
  if (kd.link) out.push(link(kd.link[0], kd.link[1], 'out'));
  const main = hot ? 'go' : 'whole'; out.push(kd.once ? row(btn('end', 'סיימתי עם זה', () => remove(id, 'ירד מהרשימה'), main), hot && bell, btn('again', 'האריכו את זה', () => renew(id)), btn('edit', 'לערוך', () => edit(id)))
    : row(btn('again', 'חידשתי', () => renew(id), main), hot && bell, btn('edit', 'לערוך', () => edit(id)), btn('end', 'למחוק', () => remove(id, 'נמחק')))); return out;
}
// The roll at the top: the days until there is something to do
let bigNow = ''; function big(left, hot) { const key = `${left}/${hot}`; if (key === bigNow) return; bigNow = key; $('big').style.setProperty('--r', `${radius(left, 46, 13).toFixed(2)}px`); $('big-roll').innerHTML = face(left, 0, 46, 13); $('big').classList.toggle('warn', hot); }
function trouble() { const text = store.bad ? 'השינוי האחרון עוד לא נשמר.' : store.state === 'lost' ? 'הקשר לרשימה נותק. צריך לטעון את הדף מחדש.' : store.state === 'memory' ? 'כאן אי אפשר לשמור. מה שיתווסף ייעלם כשהדף ייסגר.' : store.state === 'slow' && store.list().length ? 'זו רשימה מהפעם הקודמת. ייתכן שהיא לא עדכנית.' : '', t = $('trouble'); t.hidden = !text; if (text) $('mine').hidden = false; if (t.dataset.is !== text) { t.dataset.is = text; t.replaceChildren(text); if (store.bad) { const b = el('button', '', 'לנסות שוב'); b.type = 'button'; b.onclick = () => store.retry(); t.append(' ', b); } }
  set($('where'), store.state === 'local' ? 'הרשימה נשמרת רק בדפדפן הזה.' : store.state === 'memory' ? 'הרשימה לא נשמרת כאן.' : 'הרשימה נשמרת בחשבון שלך. אף אחד אחר לא רואה אותה.'); }

// What a person can do
const item = id => store.list().find(it => it.id === id);
function toggle(id, on = !open.has(id)) { on ? open.add(id) : open.delete(id); cards.get(id)?.classList.remove('fresh'); draw(); }
function show(id) { open.add(id); draw(); const li = cards.get(id); li?.scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); li?.querySelector('.strip').focus({ preventScroll: true }); }
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghijklmnopqrstuvwxyz234567'[b % 32]).join('');
async function add(k, from, extra) { const got = await form.ask({ k, from, ...extra }); if (!got) return; const id = newId(); store.save(id, got); show(id); toast(`נשמר: ${called(got)}`, 'להוסיף עוד', () => toAdd()); }
async function edit(id) { const it = item(id), got = it && await form.ask({ id, k: it.k, from: it }); if (!got || !item(id)) return; const { n, t, l, ...rest } = item(id); store.save(id, { ...rest, ...got }); show(id); toast('נשמר'); }
async function renew(id) {
  const it = item(id), got = it && await form.ask({ id, k: it.k, from: it, renew: true, name: title(it) }); if (!got || !item(id)) return; const old = item(id), li = cards.get(id), a = Math.max(0, between(now, old.e)), b = Math.max(0, between(now, got.e)); li.dataset.busy = 1;
  store.save(id, { ...old, e: got.e, s: [], h: [...(old.h || []), old.e].slice(-10) }); open.delete(id); draw(); li.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' }); li.querySelector('.strip').focus({ preventScroll: true }); wind(li, a, b, measure(item(id), now).lead); toast(`חודש עד ${short(got.e, now)}`, 'לבטל', () => { store.save(id, old); draw(); });
}
// Paper goes back on the roll
function wind(li, a, b, lead) { const t0 = performance.now(), end = () => { delete li.dataset.busy; li.dataset.size = ''; draw(); }; if (still.matches || b <= a) return end(); (function turn(t) { const p = Math.min(1, Math.max(0, t - t0) / 1100), q = 1 - (1 - p) ** 3; if (!li.isConnected || p === 1) return end(); roll(li, a + (b - a) * q, lead); li.querySelector('.coil').style.transform = `rotate(${-900 * q}deg)`; li.querySelector('.coil').style.transition = 'none'; requestAnimationFrame(turn); })(t0); }
function remove(id, text) { const it = item(id); if (!it) return; store.drop(id); toast(`${text}: ${called(it)}`, 'לבטל', () => { store.save(id, it); show(id); }); }
function tick(id, key, on) { const it = item(id); if (it) store.save(id, { ...it, s: on ? [...new Set([...(it.s || []), key])] : (it.s || []).filter(k => k !== key) }); }
function toAdd() { $('add').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' }); $('h-add').focus({ preventScroll: true }); } $('new').onclick = toAdd;

let gone = 0; function toast(text, label, act) { clearTimeout(gone); const t = $('toast'), s = el('span', '', text); t.replaceChildren(s); if (label) { const b = el('button', '', label); b.type = 'button'; b.onclick = () => { t.replaceChildren(); act(); }; t.append(b); } const bye = () => { if (t.matches(':hover, :focus-within')) gone = setTimeout(bye, 2000); else t.replaceChildren(); }; gone = setTimeout(bye, label ? 9000 : 4000); }

// Every date in one file, where the page may save files
let saver = null; window.claude?.use('downloads').then(d => { saver = d; draw(); }, () => {});
$('ics').onclick = async () => { try { await saver.save({ filename: 'before-it-ends.ics', data: ics(store.list(), now) }); toast('הקובץ מוכן. פתיחה שלו מוסיפה את התאריכים ליומן.'); } catch (e) { if (e?.code === 'declined') return; if (['host_unavailable', 'unavailable', 'not_granted', 'capability_disabled', 'capability_removed', 'extension_not_enabled'].includes(e?.code)) { saver = null; draw(); toast('כאן אי אפשר לשמור קובץ. אפשר להוסיף ליומן מתוך כל גליל.'); } else toast('הקובץ לא נשמר. אפשר לנסות שוב בעוד רגע.'); } };

// A photo of the document fills in the form
let eyes = null; reader().then(r => { eyes = r; if (r) { $('file').accept = r.accept; $('photo').hidden = false; } }); $('photo').onclick = () => { $('file').value = ''; $('file').click(); };
$('file').onchange = async () => {
  const f = $('file').files[0]; if (!f || !eyes) return; const url = URL.createObjectURL(f), stop = new AbortController(); let turn = 0;
  const fill = (k, from, text) => { const mine = ++turn; add(k, from, { photo: true }).then(() => { if (mine === turn) { stop.abort(); URL.revokeObjectURL(url); } }); form.look(url, text); };
  fill('other', {}, 'Claude קורא את המסמך. זה יכול לקחת עד דקה.'); form.reading(() => stop.abort());
  try { const a = await eyes.read(f, now, stop.signal); if (!stop.signal.aborted) fill(a.kind, { e: a.end || '', n: a.name, start: a.start, long: a.long }, a.end ? `${a.saw} כדאי לוודא שהתאריך נכון.`.trim() : 'לא מצאתי תאריך במסמך. אפשר להקליד אותו.'); }
  catch (e) { if (stop.signal.aborted) return; fill('other', {}, TROUBLE[e?.code] || 'הקריאה לא הצליחה. אפשר להקליד את התאריך, או לנסות שוב.'); if (GONE.includes(e?.code)) { eyes = null; $('photo').hidden = true; } }
};

addEventListener('visibilitychange', () => document.hidden || draw()); setInterval(() => today() !== now && draw(), 30000);
addEventListener('claude:export', e => e.detail.setRows('#mine', store.list().map(it => { const x = measure(it, now); return { 'מה': called(it), 'בתוקף עד': it.e, 'להתחיל לטפל': x.start, 'מצב': remain(now, it.e), 'מה לעשות': steps(it, now).map(s => `${(it.s || []).includes(s.key) ? '✓ ' : ''}${s.text}`).join('; '), 'הערה': it.t || '', 'קישור': kind(it).link?.[1] || '' }; })));
// A new version of the page puts back what was open and what was typed
const hot = window.claude?.hot; hot?.snapshot(() => ({ open: [...open], form: form.draft() }));
const begin = (d = {}) => { for (const id of d.open || []) open.add(id); store.start(); draw(); const f = d.form; if (f) { if (f.renew || f.id) { const go = () => { if (!item(f.id)) return setTimeout(go, 400); (f.renew ? renew : edit)(f.id); form.restore(f); }; go(); } else { add(f.k, f.from, { photo: f.photo }); form.restore(f); } } };
hot?.ready ? hot.ready(begin) : begin(hot?.data);
