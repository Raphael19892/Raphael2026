// What the reader keeps for each siman: learned, bookmark, note. {n: {done: date, star: 1, note: text}}
// Kept in this browser, and in the reader's private store when the page is given one.
import {$, esc, hebG, toast} from './core.js';

const KEY = 'shulchan-mine';
let M = {}, store = null, live = false;
const queue = {};
try { M = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const local = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch {} };
export const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

export const mine = n => M[n] || {};
export const all = () => Object.entries(M).map(([n, x]) => ({n: +n, ...x}));
export const learned = () => all().filter(x => x.done);

// `wait` marks a change the private store has not confirmed yet.
export function change(n, patch) {
  const x = {...M[n], ...patch, wait: 1};
  for (const k in x) if (!x[k]) delete x[k];
  M[n] = x;
  local();
  push(n);
  document.dispatchEvent(new CustomEvent('mine', {detail: n}));
}
function push(n) {
  if (!live) return;
  queue[n] = (queue[n] || Promise.resolve()).then(async () => {
    const {wait, ...x} = M[n] || {};
    if (!wait) return;
    const now = JSON.stringify(x), ref = store.doc('s' + n);
    try {
      await (Object.keys(x).length ? ref.set(x) : ref.delete());
      const {wait: _, ...y} = M[n];
      if (JSON.stringify(y) === now) { Object.keys(y).length ? M[n] = y : delete M[n]; local(); }
    } catch (e) {
      if (['revoked', 'not_granted', 'invalid_argument'].includes(e.code)) live = false;
      if (e.code === 'quota_exceeded') toast('האחסון המשותף מלא. ההתקדמות נשמרת רק במכשיר הזה.');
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
    let moved = false;
    for (const {type, doc} of snap.docChanges()) {
      const n = +doc.id.slice(1);
      if (!n || doc.metadata.hasPendingWrites || M[n]?.wait) continue;
      if (type === 'removed') delete M[n]; else M[n] = {...doc.data()};
      moved = true;
    }
    if (!snap.metadata.fromCache && !live) {
      live = true;
      Object.keys(M).forEach(n => { if (M[n].wait) push(n); });
    }
    if (moved) { local(); document.dispatchEvent(new CustomEvent('mine', {detail: 0})); }
  }, () => { live = false; });
}

const icon = i => `<svg class="icon" aria-hidden="true"><use href="#i-${i}"/></svg>`;
export const own = n => `<div class="own"><button id="star" aria-pressed="${!!mine(n).star}" aria-label="סימנייה" title="סימנייה">${icon('mark')}</button><button id="pen" aria-expanded="false" aria-controls="memo" aria-label="הערה שלי" title="הערה שלי"${mine(n).note ? ' class="has"' : ''}>${icon('note')}</button></div>`;
export const memo = n => `<div id="memo"${mine(n).note ? '' : ' hidden'}><label for="memo-t">ההערה שלי לסימן ${hebG(n)}</label><textarea id="memo-t" rows="3">${esc(mine(n).note || '')}</textarea></div>`;
const doneText = n => icon('done') + (mine(n).done ? 'למדתי את הסימן' : 'לסמן שלמדתי את הסימן');
export const doneButton = n => `<button class="btn" id="done" aria-pressed="${!!mine(n).done}">${doneText(n)}</button>`;
export function wire(el, n) {
  const done = $('#done', el), star = $('#star', el), pen = $('#pen', el), memo = $('#memo', el), t = $('textarea', memo);
  done.onclick = () => { const v = !mine(n).done; change(n, {done: v ? today() : 0}); done.setAttribute('aria-pressed', v); done.innerHTML = doneText(n); if (v) toast(`למדתם ${learned().length} מתוך 697 סימנים`); };
  star.onclick = () => { const v = !mine(n).star; change(n, {star: v ? 1 : 0}); star.setAttribute('aria-pressed', v); toast(v ? 'נשמר בסימניות, בדף הבית' : 'הסימנייה הוסרה'); };
  pen.setAttribute('aria-expanded', !memo.hidden);
  pen.onclick = () => { memo.hidden = !memo.hidden; pen.setAttribute('aria-expanded', !memo.hidden); if (!memo.hidden) t.focus(); };
  let timer;
  t.oninput = () => { pen.classList.toggle('has', !!t.value.trim()); clearTimeout(timer); timer = setTimeout(() => change(n, {note: t.value.trim()}), 400); };
  t.onblur = () => { clearTimeout(timer); if (t.value.trim() !== (mine(n).note || '')) change(n, {note: t.value.trim()}); };
}
