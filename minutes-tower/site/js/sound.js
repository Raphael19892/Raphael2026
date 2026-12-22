// Sound is off until someone asks for it. The tune is read straight off the wall: sixteen columns of tiles are sixteen
// beats, a tile's height is its pitch, and only the light and the accent tiles ring.
const DAY = [0, 2, 4, 7, 9], NIGHT = [0, 3, 5, 7, 10];
export class Sound {
  constructor(tiles) { this.tiles = tiles; this.on = false; this.ctx = null; this.night = 0; this.step = 0; this.at = 0; this.cell = 0; this.quiet = false; }
  async toggle() {
    if (!this.ctx) { try { this.build(); } catch { return false; } }
    this.on = !this.on; try { if (this.on) await this.ctx.resume(); } catch { this.on = false; }
    this.master.gain.setTargetAtTime(this.on ? .9 : 0, this.ctx.currentTime, .25); this.at = this.ctx.currentTime + .4; return this.on;
  }
  build() {
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), m = this.master = C.createGain(); m.gain.value = 0;
    const comp = C.createDynamicsCompressor(); m.connect(comp); comp.connect(C.destination);
    // a small room made of noise
    const len = C.sampleRate * 2.4, ir = C.createBuffer(2, len, C.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const rev = C.createConvolver(); rev.buffer = ir; this.wet = C.createGain(); this.wet.gain.value = .32; this.wet.connect(rev); rev.connect(m);
    // the sea: brown noise that breathes
    const nb = C.createBuffer(1, C.sampleRate * 6, C.sampleRate), nd = nb.getChannelData(0); let v = 0; for (let i = 0; i < nd.length; i++) { v = (v + .02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = v * 3.2; } for (let i = 0; i < 4000; i++) nd[i] = nd[i] * i / 4000 + nd[nd.length - 4000 + i] * (1 - i / 4000);
    const src = C.createBufferSource(); src.buffer = nb; src.loop = true; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; this.sea = C.createGain(); this.sea.gain.value = .11; const lfo = C.createOscillator(), lg = C.createGain(); lfo.frequency.value = .085; lg.gain.value = .055; lfo.connect(lg); lg.connect(this.sea.gain); lfo.start(); src.connect(lp); lp.connect(this.sea); this.sea.connect(m); src.start();
  }
  note(deg, t, vol = .16, len = 1.7) {                      // one tooth of a music box
    const C = this.ctx, sc = this.night > .5 ? NIGHT : DAY, f = 220 * Math.pow(2, (sc[((deg % 5) + 5) % 5] + 12 * Math.floor(deg / 5)) / 12), g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + len);
    for (const [k, a, d] of [[1, 1, 1], [2.756, .34, .45], [5.404, .10, .2]]) { const o = C.createOscillator(), q = C.createGain(); o.type = 'sine'; o.frequency.value = f * k; q.gain.setValueAtTime(a, t); q.gain.exponentialRampToValueAtTime(.001, t + len * d); o.connect(q); q.connect(g); o.start(t); o.stop(t + len + .05); }
    g.connect(this.master); g.connect(this.wet);
  }
  column(i, x) {                                           // highest ringing tile in column x of apartment i, or -1
    const h = Math.floor(i / 60), m = i % 60, X = (59 - m) * 16 + 15 - x; let best = -1, rare = 0; for (let y = 0; y < 24; y++) { const v = this.tiles(h, X, y); if (v >= 3) { const w = v * 10 + (24 - y) * .2; if (w > rare) { rare = w; best = 23 - y; } } } return best;
  }
  pluck(i, vol = .13) { if (this.on) { const c = this.column(i, 7); this.note(Math.round((c < 0 ? (i * 7) % 11 : c) * .55) + 2, this.ctx.currentTime + .01, vol, 1.3); } }
  chime(hour) { if (!this.on) return; const t = this.ctx.currentTime; if (hour < 0) { this.note(10, t, .14, 2.4); this.note(13, t + .16, .10, 2.4); } else { const n = hour % 12 || 12; for (let k = 0; k < n; k++) this.note(4, t + k * .62, .22, 2.6); } }
  tick(cell, night, playing) {                             // called every frame; schedules the next beats a little ahead
    if (!this.on) return; this.night = night; const C = this.ctx; if (this.cell !== cell) { this.cell = cell; this.step = 0; } if (!playing) { this.at = Math.max(this.at, C.currentTime + .6); return; } if (this.at < C.currentTime) this.at = C.currentTime + .05;
    while (this.at < C.currentTime + .25) { const s = this.step % 40; if (s < 32) { const c = this.column(cell, s % 16), last = this.last; if (c >= 0 && !(c === last && s % 2)) this.note(Math.round(c * .55) + (s >= 16 ? 1 : 0), this.at, .085 + .05 * (s % 4 === 0), 1.8); this.last = c; } this.step++; this.at += .27; }
  }
}
