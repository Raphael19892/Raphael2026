// What the reader keeps for each siman: learned, bookmark, note. {n: {done: date, star: 1, note: text}}
// Kept in this browser, and in the reader's private store when the page is given one.
import {$, esc, hebG, icon, toast} from './core.js';

const KEY = 'shulchan-mine', FIELDS = ['done', 'star', 'note'];
let M = {}, store = null, live = false, kept = true;
// Another tab may have written since: read again before every change. A browser that keeps nothing goes on from memory.
const read = () => { if (kept) try { M = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); kept = true; } catch { kept = false; } };
let tell = () => {};
export const watch = f => { tell = f; }; // the one page that is open is told of every change
read();
addEventListener('storage', e => { if (e.key === KEY || !e.key) { read(); tell(); } });
export const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

// Where it is kept, in words for the reader.
export const where = () => live ? 'באחסון הפרטי שלכם ב־Claude, לכל המכשירים שלכם' : kept ? 'רק בדפדפן הזה, עד שתנקו את הנתונים שלו' : 'רק עד סגירת הדף, כי הדפדפן אינו שומר נתונים';

export const mine = n => M[n] || {};
export const all = () => Object.entries(M).map(([n, x]) => ({n: +n, ...x}));
export const learned = () => all().filter(x => x.done);

// `wait` names the fields that the private store has not confirmed yet.
const waits = x => Array.isArray(x?.wait) ? x.wait : x?.wait ? FIELDS : [];
const put = (n, x, wait) => {
  const y = {};
  FIELDS.forEach(k => { if (x[k]) y[k] = x[k]; });
  if (wait.length) y.wait = wait;
  if (Object.keys(y).length) M[n] = y; else delete M[n];
};
export function change(n, patch) {
  read();
  put(n, {...M[n], ...patch}, [...new Set([...waits(M[n]), ...Object.keys(patch)])]);
  save();
  push(n);
  tell();
}
// One write at a time, and only the fields that were changed here: a note just written on another device stays.
let queue = Promise.resolve();
const fresh = {}; // fields the store took a moment ago; a picture of the store from before that does not undo them
function push(n, tries = 0) {
  queue = queue.then(async () => {
    read();
    const w = waits(M[n]), patch = {};
    if (!live || !w.length) return;
    w.forEach(k => { patch[k] = M[n][k] || null; });
    const doc = store.doc('s' + n);
    try {
      await doc.update(patch).catch(e => { // refused when there is no such document yet
        if (e.code !== 'invalid_argument') throw e;
        return Object.values(patch).some(Boolean) && doc.set(patch);
      });
      read();
      put(n, M[n] || {}, waits(M[n]).filter(k => (M[n][k] || null) !== patch[k]));
      save();
      fresh[n] = w;
      setTimeout(() => { if (fresh[n] === w) delete fresh[n]; }, 3000);
    } catch (e) {
      if (e.code === 'quota_exceeded') toast('האחסון המשותף מלא. ההתקדמות נשמרת רק במכשיר הזה.');
      else if (['invalid_argument', 'revoked', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e.code)) { live = false; tell(); }
      else if (tries < 3) setTimeout(() => push(n, tries + 1), 2000 * (tries + 1) + 1000 * Math.random());
    }
  });
}
export async function connect() {
  const c = window.claude;
  if (!c?.use) return;
  const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
  const id = db && user && await user.id();
  if (!id) return;
  store = db.collection('data/users/' + id);
  store.onSnapshot(snap => {
    if (snap.metadata.fromCache) return; // may be older than what is here
    read();
    const was = JSON.stringify(M), far = {};
    for (const d of snap.docs) if (/^s\d+$/.test(d.id)) far[d.id.slice(1)] = d;
    // The store is right about everything but what was changed here and has not reached it.
    for (const n of new Set([...Object.keys(M), ...Object.keys(far)])) {
      if (far[n]?.metadata.hasPendingWrites) continue;
      const w = waits(M[n]), x = {...far[n]?.data()};
      [...w, ...(fresh[n] || [])].forEach(k => { x[k] = M[n]?.[k]; });
      put(n, x, w);
    }
    if (JSON.stringify(M) !== was) { save(); tell(); }
    if (!live) { live = true; tell(); Object.keys(M).forEach(n => { if (M[n].wait) push(n); }); }
  }, () => { live = false; tell(); });
}

export const own = n => `<div class="own"><button id="star" aria-pressed="${!!mine(n).star}" aria-label="סימנייה" title="סימנייה">${icon('mark')}</button><button id="pen" aria-expanded="false" aria-controls="memo" aria-label="הערה שלי" title="הערה שלי"${mine(n).note ? ' class="has"' : ''}>${icon('note')}</button></div>`;
export const memo = n => `<div id="memo"${mine(n).note ? '' : ' hidden'}><label for="memo-t">ההערה שלי לסימן ${hebG(n)}</label><textarea id="memo-t" rows="3" aria-describedby="memo-w">${esc(mine(n).note || '')}</textarea><p class="soft" id="memo-w">${told()}</p></div>`;
const told = () => `ההערה נשמרת ${where()}.`;
const doneText = n => icon('done') + (mine(n).done ? 'למדתי את הסימן' : 'לסמן שלמדתי את הסימן');
export const doneButton = n => `<button class="btn" id="done" aria-pressed="${!!mine(n).done}">${doneText(n)}</button>`;
export function wire(el, n) {
  const done = $('#done', el), star = $('#star', el), pen = $('#pen', el), memo = $('#memo', el), t = $('textarea', memo);
  let timer, typed = false;
  // Also when the change came from another tab or device. What is being typed stays, and nothing on the page moves.
  watch(() => {
    const x = mine(n);
    done.setAttribute('aria-pressed', !!x.done); done.innerHTML = doneText(n);
    star.setAttribute('aria-pressed', !!x.star);
    if (!typed && t.value.trim() !== (x.note || '')) t.value = x.note || '';
    pen.classList.toggle('has', !!t.value.trim());
    $('#memo-w', memo).textContent = told();
  });
  done.onclick = () => { const v = !mine(n).done; change(n, {done: v ? today() : 0}); if (v) toast(`למדתם ${learned().length} מתוך 697 סימנים`); };
  star.onclick = () => { const v = !mine(n).star; change(n, {star: v ? 1 : 0}); toast(v ? 'נשמר בסימניות, בדף הבית' : 'הסימנייה הוסרה'); };
  pen.setAttribute('aria-expanded', !memo.hidden);
  pen.onclick = () => { memo.hidden = !memo.hidden; pen.setAttribute('aria-expanded', !memo.hidden); if (!memo.hidden) t.focus(); };
  const keep = () => { clearTimeout(timer); if (typed) { typed = false; change(n, {note: t.value.trim()}); } };
  t.oninput = () => { typed = true; pen.classList.toggle('has', !!t.value.trim()); clearTimeout(timer); timer = setTimeout(keep, 400); };
  t.onblur = keep;
}
