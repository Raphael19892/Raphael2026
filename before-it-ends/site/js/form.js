// The one form: adding a thing, changing it, and renewing it. The page may not submit forms where it is shown, so saving is a
// plain click, or Enter in a field.
import { real, today, between, plusMonths, monthEnd, MONTHS, long as longDate } from './dates.js';
import { KINDS } from './kinds.js';
import { renewed } from './plan.js';
const $ = id => document.getElementById(id), dlg = $('form'), opt = (v, t) => new Option(t, v);
const LEADS = [[3, '3 ימים לפני'], [7, 'שבוע לפני'], [14, 'שבועיים לפני'], [21, '3 שבועות לפני'], [30, 'חודש לפני'], [45, 'חודש וחצי לפני'], [60, 'חודשיים לפני'], [90, '3 חודשים לפני'], [180, 'חצי שנה לפני'], [270, '9 חודשים לפני']];
const LONGS = [[1, 'חודש'], [2, 'חודשיים'], [3, '3 חודשים'], [6, 'חצי שנה'], [12, 'שנה'], [18, 'שנה וחצי'], [24, 'שנתיים'], [36, '3 שנים'], [48, '4 שנים'], [60, '5 שנים'], [84, '7 שנים'], [120, '10 שנים']];
$('f-what').autofocus = true;                                    // so that opening the form brings up no keyboard. In the HTML, a frame would complain about it
$('f-kind').append(...Object.entries(KINDS).map(([k, v]) => opt(k, v.name))); $('f-month').append(...MONTHS.map((t, i) => opt(i + 1, `${String(i + 1).padStart(2, '0')}, ${t}`)));
let now = today(), at = null, done = null, busy = false, alone = null, touched = false;       // at: { id, k, from, renew, name, photo }

// The three ways to say when it ends: a date, a month on a card, or a first day and a length
const kd = () => KINDS[at.k], way = () => kd().way === 'month' ? 'month' : !at.renew && $('f-way-start').checked ? 'start' : 'end', field = () => ({ month: 'f-month', start: 'f-start', end: 'f-end' })[way()];
const spot = () => at.renew ? '' : (way() === 'start' && kd().since) || kd().where;
function end() { const w = way(), v = $(field()).value; return w === 'month' ? monthEnd(+$('f-year').value, +v) : !real(v) ? null : w === 'end' ? v : plusMonths(v, +$('f-long').value); }
function put(e) { const [y, m] = (e || now).split('-').map(Number), first = Math.min(+now.slice(0, 4), y); $('f-end').value = e; $('f-year').replaceChildren(...Array.from({ length: Math.max(14, y - first + 1) }, (_, i) => opt(first + i, first + i))); $('f-year').value = y; $('f-month').value = m; }
function show() {
  const w = way(), e = end(), past = e && between(now, e) < 0; $('f-by-end').hidden = w !== 'end'; $('f-by-start').hidden = w !== 'start'; $('f-by-month').hidden = w !== 'month'; $('f-ways').hidden = w === 'month' || at.renew; bad('');
  $('f-out').textContent = past ? `${longDate(e)}. התאריך הזה כבר עבר.` : e && w !== 'end' ? `זה יוצא ${longDate(e)}.` : ''; $('f-where').textContent = spot() ? `${spot()}.` : '';
  for (const b of $('f-jumps').children) b.setAttribute('aria-pressed', String(b.value === e));
}
function bad(text, id) { $('f-bad').textContent = text; for (const f of ['f-name', 'f-end', 'f-start']) $(f).toggleAttribute('aria-invalid', f === id); if (id) $(id).focus(); }

// from: what is known already (an item, or what Claude read). renew: only a new date is asked for. photo: it comes from a
// picture, so what it is can be changed here too. Resolves with the fields of the item, or null when it was called off
export function ask(a) {
  now = today(); touched = false; lay(a); look(null); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; $(at.k === 'other' && !at.from.n && !at.renew && !at.photo ? 'f-name' : 'f-what').focus({ preventScroll: true });
  return new Promise(r => { done?.(null); done = r; });
}
function lay({ id = null, k, from = {}, renew = false, name = '', photo = false }) {
  at = { id, k: Object.hasOwn(KINDS, k) ? k : 'other', from, renew, name, photo }; const own = at.k === 'other', long = from.long || kd().long || 12, lead = from.l ?? kd().lead;
  $('f-kinds').hidden = !photo; $('f-kind').value = at.k; $('f-end-is').textContent = renew ? 'עד מתי זה בתוקף עכשיו?' : 'עד מתי זה בתוקף?';
  $('f-name').value = from.n || ''; $('f-name').placeholder = `למשל: ${kd().like}`; $('f-name-is').textContent = kd().which || 'של מי או של מה? לא חובה'; $(kd().which ? 'f-ways' : 'f-more').before($('f-names')); $('f-names').hidden = $('f-more').hidden = renew;
  put(renew ? renewed(from, now) : from.e || ''); $('f-start').value = from.start || ''; $(!from.e && (from.start || kd().way === 'start') ? 'f-way-start' : 'f-way-end').checked = true;
  $('f-long').replaceChildren(...(LONGS.some(l => l[0] === long) ? LONGS : [...LONGS, [long, `${long} חודשים`]]).map(([v, t]) => opt(v, t))); $('f-long').value = long;
  $('f-lead').replaceChildren(...(LEADS.some(l => l[0] === lead) ? LEADS : [...LEADS, [lead, `${lead} יום לפני`]].sort((a, b) => a[0] - b[0])).map(([v, t]) => opt(v, t))); $('f-lead').value = lead;
  $('f-note').value = from.t || ''; $('f-note-is').textContent = own ? 'מה צריך לעשות? כל שורה תהיה סעיף לסימון' : 'הערה'; $('f-more').open = !!from.t || own;
  $('f-jumps').hidden = !renew; $('f-jumps').replaceChildren(...(renew ? [6, 12, 24, 60, 120] : []).map(m => { const b = document.createElement('button'); b.type = 'button'; b.value = renewed(from, now, m); b.textContent = `עוד ${LONGS.find(l => l[0] === m)[1]}`; b.onclick = () => { put(b.value); show(); }; return b; }));
  reading(null); show();
}
// The same photo turns out to be something else: what is already filled in stays
$('f-kind').onchange = () => { const start = $('f-start').value; lay({ ...at, k: $('f-kind').value, from: { e: end() || '', n: $('f-name').value, t: $('f-note').value, start, ...(start && { long: +$('f-long').value }) } }); };
// The photo beside the form, and what is happening with it
export function look(url, text = '') { $('f-look').hidden = !url && !text; $('f-pic').hidden = !url; if (url) $('f-pic').src = url; else $('f-pic').removeAttribute('src'); $('f-seen').textContent = text; }
// While Claude reads, only the photo shows and two ways out: calling it off, or typing alone, which calls act()
export function reading(act) { busy = !!act; alone = act; dlg.classList.toggle('reading', busy); $('f-what').textContent = busy ? 'רגע אחד' : at.photo ? 'הפרטים מהמסמך' : at.name || kd().name; $('f-save').textContent = busy ? 'להקליד לבד' : 'לשמור'; }

// What was typed so far, so that a new version of the page can put it back
const FIELDS = ['f-name', 'f-end', 'f-month', 'f-year', 'f-start', 'f-long', 'f-lead', 'f-note'];
export const draft = () => dlg.open && at && !busy ? { ...at, start: $('f-way-start').checked, v: FIELDS.map(i => $(i).value) } : null;
export function restore(d) { FIELDS.forEach((f, i) => { $(f).value = d.v[i]; }); $(d.start ? 'f-way-start' : 'f-way-end').checked = true; touched = true; show(); }

const close = v => { const d = done; done = null; if (dlg.open) dlg.close(); at = null; d?.(v); };
function save() {
  if (busy) { const act = alone; reading(null); $('f-seen').textContent = ''; act(); return $('f-what').focus(); }
  const e = end(), n = $('f-name').value.replace(/\s+/g, ' ').trim(), t = $('f-note').value.trim(), l = +$('f-lead').value, typed = $(field()).value;
  if (at.k === 'other' && !n && !at.renew) return bad('חסר שם. מה זה הדבר שנגמר?', 'f-name');
  if (typed && (!e || Math.abs(+e.slice(0, 4) - +now.slice(0, 4)) > 40)) return bad(`השנה ${+typed.slice(0, 4)} נראית לא נכונה.`, field());
  if (!e) return bad(spot() ? `חסר תאריך. הוא ${spot().replace('מופיע', 'מופיע בדרך כלל')}.` : 'חסר תאריך.', field());
  close(at.renew ? { e } : { k: at.k, e, ...(n && { n }), ...(t && { t }), ...(l !== kd().lead && { l }) });
}
$('f-save').onclick = save; $('f-no').onclick = () => close(null); dlg.addEventListener('close', () => done && close(null)); dlg.addEventListener('submit', e => e.preventDefault());
dlg.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.matches('input')) { e.preventDefault(); save(); } });
dlg.addEventListener('input', e => { touched = true; if (at && e.target.id !== 'f-note') show(); });
// A tap beside the form closes it, unless something was typed in it
dlg.addEventListener('click', e => { const r = dlg.getBoundingClientRect(); if (e.target === dlg && !touched && !busy && (e.clientY > r.bottom || e.clientY < r.top || e.clientX < r.left || e.clientX > r.right)) close(null); });
