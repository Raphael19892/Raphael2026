// Who has been met: 1,440 bits, kept in this browser. When the page runs inside Claude the same bits also go to the
// reader's own private corner of the page's data, so a phone and a computer remember the same residents.
const KEY = 'minutes-tower.met', N = 1440, BYTES = N / 8;
const enc = a => btoa(String.fromCharCode(...a)), dec = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export class Met {
  constructor() { this.bits = new Uint8Array(BYTES); this.onchange = () => {}; this.remote = null; try { const s = localStorage.getItem(KEY); if (s) this.merge(dec(s)); } catch { /* private mode: memory only */ } addEventListener('storage', e => { if (e.key === KEY && e.newValue) try { if (this.merge(dec(e.newValue))) this.onchange(); } catch { /* not ours */ } }); }
  has(i) { return (this.bits[i >> 3] >> (i & 7)) & 1; }
  get count() { let n = 0; for (let b of this.bits) for (; b; b &= b - 1) n++; return n; }
  get text() { return enc(this.bits); }
  list() { const a = []; for (let i = 0; i < N; i++) if (this.has(i)) a.push(i); return a; }
  // Bits are only ever added, so two devices can be joined in any order.
  merge(b) { let grew = false; for (let i = 0; i < BYTES; i++) { const v = this.bits[i] | (b[i] || 0); if (v !== this.bits[i]) { this.bits[i] = v; grew = true; } } return grew; }
  add(i) { if (this.has(i)) return false; this.bits[i >> 3] |= 1 << (i & 7); this.save(); this.onchange(); if (this.remote) this.remote(); return true; }
  // Another tab may have stored more since this one opened, so what is there is read again before writing.
  save() { try { try { this.merge(dec(localStorage.getItem(KEY) || '')); } catch { /* damaged: ours replaces it */ } localStorage.setItem(KEY, this.text); } catch { /* memory only */ } }
}

export async function remember(met, claude = window.claude) {
  if (!claude || !claude.use) return;
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user ? await user.id() : null; if (!id) return;
    const doc = db.doc(`data/users/${id}/met`); let stored = null, busy = false, timer = 0;
    // Nothing is written before the stored copy has been read.
    const push = async () => { if (busy || stored === null || met.text === stored) return; busy = true; const text = met.text; let ok = false; try { await doc.set({ bits: text }); stored = text; ok = true; } catch { /* the browser still remembers */ } busy = false; if (ok && met.text !== stored) later(); };
    const later = () => { clearTimeout(timer); timer = setTimeout(push, 4000); };
    doc.onSnapshot(s => { if (!s.exists && s.metadata && s.metadata.fromCache) return; const bits = s.exists ? s.data().bits : ''; stored = typeof bits === 'string' ? bits : ''; let grew = false; try { grew = met.merge(dec(stored)); } catch { /* not ours */ } if (grew) { met.save(); met.onchange(); } if (met.text !== stored) later(); }, () => {});
    met.remote = later;
  } catch { /* the page works without it */ }
}
