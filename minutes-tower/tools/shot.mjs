// node tools/shot.mjs out.png "t=07:30&view=far" [width height scale]: opens the page in a headless browser and takes a picture
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../site'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }).listen(0);
const jobs = []; const a = process.argv.slice(2); while (a.length) { const j = { out: a.shift(), q: a.shift() || '' }; jobs.push(j); if (/^\d+$/.test(a[0])) { j.w = +a.shift(); j.h = +a.shift(); if (/^[\d.]+$/.test(a[0])) j.s = +a.shift(); } }
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.env.FLAT ? ['--disable-3d-apis'] : [])] });   // FLAT=1: a browser without WebGL
for (const j of jobs) {
  const p = await b.newPage({ viewport: { width: j.w || 390, height: j.h || 760 }, deviceScaleFactor: j.s || 1.5, timezoneId: 'Asia/Jerusalem', locale: 'he-IL' });
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(j.out, m.type(), m.text().slice(0, 1200)); }); p.on('pageerror', e => console.log(j.out, 'PAGEERROR', String(e.stack || e).slice(0, 800)));
  const t0 = Date.now(); await p.goto(`http://localhost:${srv.address().port}/?still=1&${j.q}`); await p.waitForFunction(() => window.__frames >= 3 && !document.getAnimations().some(a => a.playState === 'running'), null, { timeout: 60000 }).catch(e => console.log('no frames', String(e).slice(0, 200)));
  await p.waitForTimeout(150); await p.screenshot({ path: j.out }); console.log(j.out, Date.now() - t0, 'ms'); await p.close();
}
await b.close(); srv.close();
