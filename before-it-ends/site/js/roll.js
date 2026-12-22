// A paper roll seen from its end: a spiral of paper round a core. Its area is the time that is left, so it thins faster near
// the end, as real rolls do. The pink windings inside are the days in which it is time to act.
const FULL = 730, GAP = 2.4;
export const radius = (days, R, core) => Math.sqrt(core ** 2 + (R ** 2 - core ** 2) * Math.min(1, Math.max(0, days) / FULL));
const f = n => +n.toFixed(2), at = (r, t) => { const a = Math.PI * (.5 - 2 * t); return `${f(r * Math.cos(a))} ${f(r * Math.sin(a))}`; };
// Part of the spiral, from turn a to turn b, counted inwards from the loose end at the bottom
function coil(r, a, b, gap) { let d = `M${at(r - gap * a, a)}`; for (let t = a; t < b;) { const s = Math.min(b, t + .125), q = f(r - gap * (t + s) / 2); d += `A${q} ${q} 0 0 0 ${at(r - gap * s, s)}`; t = s; } return d; }
// left: days until the end; lead: days before the end that are pink
export function face(left, lead, R = 28, core = 8) {
  const r = radius(left, R, core), hot = Math.min(r, radius(Math.min(left, lead), R, core)), gap = GAP * Math.max(1, R / 44), mid = (r - hot) / gap, end = (r - core) / gap, w = core / 8;
  return `<svg viewBox="${f(-r)} ${f(-r)} ${f(2 * r)} ${f(2 * r)}" aria-hidden="true"><circle class="side" r="${f(r)}"/>${left > 0 ? `<circle class="pink" r="${f(hot)}"/>` : ''}<g class="coil">${mid > .05 ? `<path class="w" d="${coil(r, 0, mid, gap)}"/>` : ''}${end - mid > .05 ? `<path class="p" d="${coil(r, mid, end, gap)}"/>` : ''}</g><circle class="core" r="${core}"/><circle class="hole" r="${f(5 * w)}"/><path class="lip" d="M${f(-5 * w)} 0A${f(5 * w)} ${f(5 * w)} 0 0 1 ${f(5 * w)} 0A${f(5 * w)} ${f(3.4 * w)} 0 0 0 ${f(-5 * w)} 0Z"/></svg>`;
}
