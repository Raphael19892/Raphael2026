// pictures of "a day in a minute" at chosen seconds: node tools/lapse.mjs outdir 3 9 15 ...
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../site'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }).listen(0);
const [out, ...at] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 390, height: 760 }, timezoneId: 'Asia/Jerusalem' }); p.on('pageerror', e => console.log('ERR', String(e.stack).slice(0, 500))); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 900)));
await p.goto(`http://localhost:${srv.address().port}/?dev=1&view=lapse&t=04:00:20`); await p.waitForFunction(() => window.__frames > 1); const t0 = Date.now(); let k = 0;
for (const s of at.map(Number)) { await p.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - t0))); await p.screenshot({ path: `${out}/${String(k++).padStart(2, '0')}.png` }); }
console.log(await p.evaluate(() => { const g = window.tower.gl.info; return JSON.stringify({ calls: g.render.calls, tris: g.render.triangles, frames: window.__frames }); })); await b.close(); srv.close();
