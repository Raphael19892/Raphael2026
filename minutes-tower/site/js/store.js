// Who has been met. 1,440 bits, kept in this browser and, when the page runs inside Claude and allows it, with the reader's own page data.
const KEY = 'minutes-tower.met', N = 1440;
const enc = a => btoa(String.fromCharCode(...a)), dec = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export class Met {
  constructor() { this.bits = new Uint8Array(N / 8); this.onchange = () => {}; this.remote = null; this.timer = 0; try { const s = localStorage.getItem(KEY); if (s) this.merge(dec(s)); } catch { /* private mode: memory only */ } }
  has(i) { return (this.bits[i >> 3] >> (i & 7)) & 1; }
  get count() { let n = 0; for (let b of this.bits) for (; b; b &= b - 1) n++; return n; }
  list() { const a = []; for (let i = 0; i < N; i++) if (this.has(i)) a.push(i); return a; }
  merge(b) { let grew = false; for (let i = 0; i < this.bits.length; i++) { const v = this.bits[i] | (b[i] || 0); if (v !== this.bits[i]) { this.bits[i] = v; grew = true; } } return grew; }
  add(i) { if (this.has(i)) return false; this.bits[i >> 3] |= 1 << (i & 7); this.save(); this.onchange(); return true; }
  save() { try { localStorage.setItem(KEY, enc(this.bits)); } catch { /* memory only */ } if (this.remote) { clearTimeout(this.timer); this.timer = setTimeout(() => this.remote(enc(this.bits)), 4000); } }
}
