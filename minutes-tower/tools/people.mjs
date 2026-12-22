// node tools/people.mjs out.png [first apartment] [prop ids...]: a contact sheet of residents drawn by site/js/figure.js
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../site'), T = { js: 'text/javascript', json: 'application/json' };
const page = `<!doctype html><body style="margin:0;background:#777"><script type=module>
import { person, drawResident, drawProp } from '/js/figure.js';
const a = new URLSearchParams(location.search), first = +a.get('n'), ids = a.get('p') ? a.get('p').split(',') : null, P = await (await fetch('/data/props.json')).json(), all = Object.keys(P.props);
const moods = ['calm','happy','sly','worried','sad','sleepy','surprised','proud','focused','inlove'], wears = ['', '', 'pajamas', 'apron', '', 'uniform', 'raincoat', '', 'scarf', 'robe', 'suit', '', 'overalls', 'sweater', 'hat', ''];
const W = 200, H = 300, cols = 8, rows = 4, k = 2, c = document.createElement('canvas'); c.width = W * cols * 1; c.height = H * rows * 1; document.body.append(c); const g = c.getContext('2d');
for (let i = 0; i < cols * rows; i++) {
  const n = first + i * 7, id = ids ? ids[i % ids.length] : all[(n * 31) % all.length], half = { g: i % 2 ? 'f' : 'm', age: ['adult', 'adult', 'old', 'child', 'adult', 'old', 'adult', 'child'][i % 8], mood: moods[(i * 3 + (i >> 3)) % 10], wear: wears[(i * 5 + 3) % 16] };
  const q = person(n, half), def = P.props[id], dir = n % 2 ? 1 : -1, R = drawResident(q, def, def.p, dir, k), pr = drawProp(def, P.palette, k);
  g.save(); g.beginPath(); g.rect((i % cols) * W, (i / cols | 0) * H, W - 4, H - 4); g.clip(); g.translate((i % cols) * W + W / 2, (i / cols | 0) * H); g.fillStyle = ['#e9cfa4','#a9cfc6','#e7b9a0','#8fa3c4'][i % 4]; g.fillRect(-W / 2, 0, W, H);
  const s = W / 303, hx = def.p === 'table' ? -dir * 34 : def.p === 'floor' || def.p === 'wall' || def.p === 'hang' || def.p === 'air' ? -dir * 36 : 0, hy = 455 - 79 - R.low + (q.child ? 0 : 0); g.scale(s, s); g.translate(hx, hy);
  const items = [...R.layers.filter(l => l.id !== 'blink').map(l => ({ z: l.z, f: () => g.drawImage(l.pen.c, -l.pen.ox, -l.pen.oy, l.pen.w, l.pen.h) })), { z: R.prop.z, f: () => { const S = R.prop.s; g.drawImage(pr.pen.c, R.prop.x - pr.w * S / 2 - 14 * S, R.prop.y - pr.h * S / 2 - 14 * S, pr.pen.w * S, pr.pen.h * S); } }, { z: -4.05, f: () => { g.fillStyle = '#8a5a3c'; g.fillRect(-400, R.low, 800, 400); g.fillStyle = '#a3704b'; g.fillRect(-400, R.low, 800, 30); } }].sort((a, b) => a.z - b.z);
  for (const t of items) t.f(); g.restore(); g.fillStyle = '#000'; g.font = '11px sans-serif'; g.fillText(id + ' ' + half.mood + ' ' + half.wear + ' ' + q.style, (i % cols) * W + 4, (i / cols | 0) * H + 12);
}
window.ok = 1;
</script>`;
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(page); } fs.readFile(path.join(root, u), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[u.split('.').pop()] || 'text/plain' }); r.end(b); }); }).listen(0);
const [out, n = '3', ...ids] = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1200 } });
p.on('pageerror', e => console.log('ERR', String(e.stack).slice(0, 600))); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 300)));
await p.goto(`http://localhost:${srv.address().port}/?n=${n}&p=${ids.join(',')}`); await p.waitForFunction('window.ok', null, { timeout: 15000 }).catch(() => console.log('not finished')); await p.screenshot({ path: out }); await b.close(); srv.close();
