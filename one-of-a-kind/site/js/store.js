// Every animal that ever hatched is a short line: its seed, the sand it was born on, which of its possible names it got,
// how much it trusts you, and when it hatched.
// Kept in this browser. Inside Claude the same list also goes to the reader's own private corner of the page's data.
import { SANDS } from './genes.js';
const KEY = 'one-of-a-kind.beach', LEARNED = 'one-of-a-kind.learned', MAX = 400, sands = new Set(SANDS.map(s => s.id));
const sound = r => r && typeof r.s === 'string' && /^[a-z0-9]{2,16}\.[a-z0-9]{2,16}$/.test(r.s) && sands.has(r.w) && Number.isFinite(r.t) && Number.isFinite(r.d) && (r.n === undefined || Number.isInteger(r.n) && r.n >= 0 && r.n < 250);

export class Shelf {
  constructor() { this.list = []; this.onchange = () => {}; this.remote = null; this.timer = 0; this.learned = new Set(); try { this.merge(JSON.parse(localStorage.getItem(KEY) || '[]')); this.learned = new Set(JSON.parse(localStorage.getItem(LEARNED) || '[]')); } catch { /* private mode: memory only */ } addEventListener('storage', e => { if (e.key === KEY && e.newValue) try { if (this.merge(JSON.parse(e.newValue))) this.onchange(); } catch { /* not ours */ } }); }
  // Lists are joined by seed; trust only counts up between copies, so two devices can be joined in any order.
  merge(list) { let grew = false; if (!Array.isArray(list)) return false; for (const r of list) { if (!sound(r)) continue; const own = this.list.find(o => o.s === r.s), t = Math.max(0, Math.min(1, r.t)); if (!own) { this.list.push({ s: r.s, w: r.w, n: r.n || 0, t, d: r.d }); grew = true; } else if (t > own.t + .005) { own.t = t; grew = true; } } if (grew) { this.list.sort((a, b) => a.d - b.d); if (this.list.length > MAX) this.list.splice(0, this.list.length - MAX); } return grew; }
  get text() { return JSON.stringify(this.list.map(r => ({ ...r, t: Math.round(r.t * 100) / 100 }))); }
  add(r) { this.list.push(r); this.save(); this.remote?.(); }
  touch() { if (!this.timer) this.timer = setTimeout(() => { this.timer = 0; this.save(); this.remote?.(); }, 2500); }
  save() { try { try { this.merge(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { /* damaged: ours replaces it */ } localStorage.setItem(KEY, this.text); } catch { /* memory only */ } }
  learn(k) { if (this.learned.has(k)) return false; this.learned.add(k); try { localStorage.setItem(LEARNED, JSON.stringify([...this.learned])); } catch { /* memory only */ } return true; }
}

export async function remember(shelf, claude = window.claude) {
  if (!claude || !claude.use) return;
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user ? await user.id() : null; if (!id) return;
    const doc = db.doc(`data/users/${id}/beach`); let stored = null, busy = false, timer = 0, count = -1;
    const push = async () => { if (busy || stored === null || shelf.text === stored) return; busy = true; const text = shelf.text; let ok = false; try { await doc.set({ list: text }); stored = text; count = shelf.list.length; ok = true; } catch { /* the browser still remembers */ } busy = false; if (ok && shelf.text !== stored) later(); };
    // a new animal is sent soon, a little more trust can wait
    const later = () => { const fresh = shelf.list.length !== count; if (timer && !fresh) return; clearTimeout(timer); timer = setTimeout(() => { timer = 0; push(); }, fresh ? 2000 : 9000); };
    addEventListener('visibilitychange', () => { if (document.hidden && timer) { clearTimeout(timer); timer = 0; push(); } });
    // A copy from this device's cache may be older than what another device saved: read it, but write nothing until the
    // real one has come.
    doc.onSnapshot(s => {
      const text = s.exists ? s.data().list : '', cached = !!s.metadata?.fromCache; let list = [], grew = false; try { list = JSON.parse(text || '[]'); grew = shelf.merge(list); } catch { /* not ours */ } if (grew) { shelf.save(); shelf.onchange(); }
      if (!cached) { stored = typeof text === 'string' ? text : ''; count = Array.isArray(list) ? list.length : 0; } if (stored !== null && shelf.text !== stored) later();
    }, () => {});
    shelf.remote = later;
  } catch { /* the page works without it */ }
}
