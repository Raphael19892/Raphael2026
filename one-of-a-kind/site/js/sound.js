// Sound is off until someone asks for it. Every animal has its own voice: a kind of throat, a pitch and a short tune.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Sound {
  constructor() { this.on = false; this.ctx = null; this.last = 0; this.width = 400; }
  async toggle() {
    if (!this.ctx) { try { this.build(); } catch { return false; } }
    this.on = !this.on; try { if (this.on) await this.ctx.resume(); } catch { this.on = false; } this.master.gain.setTargetAtTime(this.on ? .85 : 0, this.ctx.currentTime, .12); return this.on;
  }
  build() {
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), m = this.master = C.createGain(), comp = C.createDynamicsCompressor(); m.gain.value = 0; m.connect(comp); comp.connect(C.destination);
    const nb = this.noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, freq, q) => { const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(m); s.start(); return { f, g }; };
    this.drag = loop('bandpass', 2100, .7); const wind = loop('lowpass', 260, .4); wind.g.gain.value = .05; const lfo = C.createOscillator(), lg = C.createGain(); lfo.frequency.value = .07; lg.gain.value = .028; lfo.connect(lg); lg.connect(wind.g.gain); lfo.start();
    const o = C.createOscillator(), am = C.createGain(), lo = C.createOscillator(), la = C.createGain(), lp = C.createBiquadFilter(); this.purrs = C.createGain(); o.type = 'sawtooth'; o.frequency.value = 54; am.gain.value = .5; lo.frequency.value = 23; la.gain.value = .5; lo.connect(la); la.connect(am.gain); lp.type = 'lowpass'; lp.frequency.value = 330; this.purrs.gain.value = 0; o.connect(am); am.connect(lp); lp.connect(this.purrs); this.purrs.connect(m); o.start(); lo.start(); this.purrOsc = o;
  }
  pan(x) { const C = this.ctx; if (!C.createStereoPanner) return this.master; const p = C.createStereoPanner(); p.pan.value = clamp((x / this.width - .5) * 1.3, -.8, .8); p.connect(this.master); return p; }
  hiss(x, type, f0, f1, len, vol, q = .8) { const C = this.ctx, t = C.currentTime, s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.012, len * .2)); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(f); f.connect(g); g.connect(this.pan(x)); s.start(t, Math.random()); s.stop(t + len + .02); }
  tone(out, kind, f0, f1, t, len, vol) {
    const C = this.ctx, g = C.createGain(), o = C.createOscillator(); o.type = ['sine', 'sawtooth', 'triangle', 'triangle'][kind]; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (kind === 3 ? .05 : .014)); g.gain.setTargetAtTime(0, t + len * .6, len * .16);
    if (kind === 0) { const v = C.createOscillator(), vg = C.createGain(); v.frequency.value = 7; vg.gain.value = f0 * .018; v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(t + len + .3); o.connect(g); }
    else if (kind === 1) { const f = C.createBiquadFilter(), a = C.createGain(), l = C.createOscillator(), lg = C.createGain(); f.type = 'bandpass'; f.frequency.value = f0 * 3.1; f.Q.value = 3; a.gain.value = .55; l.type = 'square'; l.frequency.value = 31; lg.gain.value = .45; l.connect(lg); lg.connect(a.gain); o.connect(f); f.connect(a); a.connect(g); l.start(t); l.stop(t + len + .3); }
    else if (kind === 3) { const f = C.createBiquadFilter(), p = C.createOscillator(); f.type = 'lowpass'; f.frequency.setValueAtTime(f0 * 1.6, t); f.frequency.linearRampToValueAtTime(f0 * 3.4, t + len * .5); p.type = 'sine'; p.frequency.setValueAtTime(f0 * 1.008, t); p.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); o.connect(f); p.connect(f); f.connect(g); p.start(t); p.stop(t + len + .3); }
    else o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .3);
  }
  voice(b, mood) {
    if (!this.on) return; const C = this.ctx, now = C.currentTime; if (now - this.last < .16) return; this.last = now; const g = b.g, base = 392 * g.pitch, out = this.pan(b.x), hz = n => base * 2 ** (n / 12), v = .13; let t = now + .02;
    const sing = (notes, len, up = 0, bend = 0) => { for (const n of notes) { const k = g.voice === 2 ? 3 : 1; for (let i = 0; i < k; i++) this.tone(out, g.voice, hz(n + up), hz(n + up + bend), t + i * len / k, len / k * .86, v); t += len * 1.12; } };
    if (mood === 'hello') sing(g.tune, .15); else if (mood === 'happy') sing(g.tune.slice(0, 3), .095, 5); else if (mood === 'ask') { sing(g.tune.slice(0, 1), .1); sing([g.tune[g.tune.length - 1]], .17, 2, 4); } else if (mood === 'scared') this.tone(out, g.voice, hz(19), hz(3), t, .2, v * 1.2); else if (mood === 'no') sing([-2, -5], .13, 0, -2);
  }
  step(b) { if (!this.on) return; const t = this.ctx.currentTime; if (t - (this.foot || 0) < .045) return; this.foot = t; if (b.g.plan === 'clicker') this.hiss(b.x, 'bandpass', 4200 * b.g.pitch, 3300 * b.g.pitch, .025, .085, 6); else this.hiss(b.x, 'lowpass', 1100, 420, .07, .12); }
  puff(b, k) { if (this.on) this.hiss(b.x, 'lowpass', 2600, 240, .3 + .2 * k, .2 * k); }
  breathe(b) { if (this.on) this.hiss(b.x, 'bandpass', 420 * b.g.pitch, 250 * b.g.pitch, 1.7, .05, 3); }
  scratch(speed) { if (this.ctx) { const t = this.ctx.currentTime, k = clamp(speed / 1100, 0, 1); this.drag.g.gain.setTargetAtTime(k * .1, t, .035); this.drag.f.frequency.setTargetAtTime(1100 + 2600 * k, t, .05); } }
  purr(b) { if (!this.ctx) return; const t = this.ctx.currentTime; this.purrs.gain.setTargetAtTime(b ? .34 : 0, t, .12); if (b) this.purrOsc.frequency.setTargetAtTime(52 * b.g.pitch, t, .1); }
  beat(x, p) { if (!this.on) return; const t = this.ctx.currentTime, out = this.pan(x); this.tone(out, 0, 74 + 30 * p, 46, t, .12, .3); this.tone(out, 0, 66 + 26 * p, 42, t + .17, .1, .2); }
  crack(x) { if (!this.on) return; for (let i = 0; i < 3; i++) setTimeout(() => this.on && this.hiss(x, 'bandpass', 2600 + Math.random() * 2600, 1900, .035, .22, 5), i * 38 * Math.random() * 2); }
  hatch(x) { if (!this.on) return; this.hiss(x, 'highpass', 1500, 3400, .5, .24); for (let i = 0; i < 4; i++) this.crack(x); const t = this.ctx.currentTime, out = this.pan(x);[0, 4, 7, 12, 16].forEach((n, i) => this.tone(out, 2, 523 * 2 ** (n / 12), 523 * 2 ** (n / 12), t + .05 + i * .055, .5, .07)); }
}
