// For browsers without WebGL: the same resident and the same words, drawn flat.
import { hhmm } from './clock.js';
import { person, drawResident, drawProp } from './figure.js';

export async function flat({ clock, words, met, data, props }) {
  const $ = id => document.getElementById(id), old = $('gl'), c = document.createElement('canvas'), body = document.body; c.id = 'gl'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'חלון פתוח ובו דייר'); old.replaceWith(c);
  body.dataset.view = 'near'; body.dataset.state = 'ready'; $('near').hidden = false; for (const id of ['goto', 'lapse', 'sound']) $(id).hidden = true; $('book').style.border = 0; $('book').onclick = () => words.book($('sheet'), $('sheetTitle'), $('sheetBody')); $('makers').onclick = () => words.makers($('sheet'), $('sheetTitle'), $('sheetBody'), last); $('closeSheet').onclick = () => $('sheet').close();
  let last = -1; const draw = async () => {
    const m = clock.read().minute; if (m === last) return; last = m; await words.tell(m, true, { story: $('story'), hint: $('hint'), makers: $('makers') }, m); met.add(m); words.paint(document.documentElement.style, Math.floor(m / 60), false);
    const h = words.get(m), f = data.floors[Math.floor(m / 60)], box = document.querySelector('main').getBoundingClientRect(), aside = box.left > 40, W = aside ? box.left : innerWidth, H = aside ? innerHeight : Math.max(260, box.top), k = Math.min(2, devicePixelRatio), g = c.getContext('2d'); c.width = innerWidth * k; c.height = innerHeight * k; g.scale(k, k); g.fillStyle = '#8d8478'; g.fillRect(0, 0, innerWidth, innerHeight);
    const s = Math.min(W * .74 / 330, (H - 76) / 500), x = W / 2, y = (H - 500 * s - 36) / 2 + 12 * s, t = 455 * s / 14, floor = Math.floor(m / 60);
    for (let r = -Math.ceil(y / t); y + r * t < H; r++) for (let q = -Math.ceil(x / t); x + q * t < W; q++) { let row = r + 5, h1 = floor; if (row < 0) { row += 24; h1++; } else if (row > 23) { row -= 24; h1--; } h1 = Math.max(0, Math.min(23, h1)); g.fillStyle = data.floors[h1].palette[words.tiles(h1, (59 - m % 60) * 16 + 8 + q, Math.max(0, Math.min(23, row)))]; g.fillRect(x + q * t + .6, y + r * t + .6, t - 1.2, t - 1.2); }
    const def = h && props.props[h.prop], kind = def ? def.p : 'none', q = person(m, h), dir = m % 2 ? 1 : -1, R = drawResident(q, def, kind, dir, 2), hx = kind === 'hand' || kind === 'over' ? 0 : -dir * 36;
    g.save(); g.fillStyle = f.trim; g.fillRect(x - 165 * s, y - 12 * s, 330 * s, 480 * s); g.beginPath(); g.rect(x - 151 * s, y, 303 * s, 455 * s); g.clip(); g.fillStyle = f.palette[3]; g.fillRect(0, 0, W, H); g.translate(x, y); g.scale(s, s); g.translate(hx, 455 - 79 - R.low);
    const items = R.layers.filter(l => l.id !== 'blink').map(l => ({ z: l.z, f: () => g.drawImage(l.pen.c, -l.pen.ox, -l.pen.oy, l.pen.w, l.pen.h) })); if (def) { const p = drawProp(def, props.palette, 2), S = R.prop.s; items.push({ z: R.prop.z, f: () => g.drawImage(p.pen.c, R.prop.x - p.w * S / 2 - 14 * S, R.prop.y - p.h * S / 2 - 14 * S, p.pen.w * S, p.pen.h * S) }); } items.push({ z: -4.05, f: () => { g.fillStyle = '#8a5a3c'; g.fillRect(-500, R.low, 1000, 400); } });
    items.sort((a, b) => a.z - b.z).forEach(i => i.f()); g.restore(); g.fillStyle = '#1c4f7c'; g.fillRect(x - 48, y + 474 * s, 96, 36); g.fillStyle = '#fffaf0'; g.font = '700 24px "Frank Ruhl Libre", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(hhmm(m), x, y + 474 * s + 19); window.__frames = 99;
  };
  await draw(); setInterval(draw, 1000); addEventListener('resize', () => { last = -1; draw(); });
}
