// node tools/tour.mjs outdir [width height]: walks through the page like a visitor and takes a picture at every stop
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../site'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }).listen(0);
const [out, w = '390', h = '760', at = '19:58:40'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: true, timezoneId: 'Asia/Jerusalem', locale: 'he-IL' });
p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|Driver Message/.test(m.text())) console.log(m.type(), m.text().slice(0, 600)); }); p.on('pageerror', e => console.log('PAGEERROR', String(e.stack || e).slice(0, 800)));
const shot = async n => { await p.screenshot({ path: `${out}/${n}.png` }); const s = await p.evaluate(() => { const S = window.tower && window.tower.S; return S ? { view: document.body.dataset.view, zoom: +S.zoom.toFixed(2), pos: +S.pos.toFixed(2), open: S.open, away: S.away, frames: window.__frames, story: document.getElementById('story').textContent.slice(0, 60), hint: document.getElementById('hint').textContent.slice(0, 70) } : {}; }); console.log(n, JSON.stringify(s)); }, wait = ms => p.waitForTimeout(ms);
await p.goto(`http://localhost:${srv.address().port}/?dev=1&t=${at}`); await p.waitForFunction(() => window.__frames > 1, null, { timeout: 60000 }); await shot('01-start');
await wait(5200); await shot('02-flying'); await wait(4500); await shot('03-near'); await wait(12000); await shot('04-next-minute');
const box = { x: +w * .5, y: +h * .3 }; await p.mouse.move(box.x, box.y); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(box.x + i * 24, box.y); await wait(60); } await shot('05-dragging'); await p.mouse.up(); await wait(1500); await shot('06-neighbour');
await p.click('#goto'); await wait(3000); await shot('07-back'); await p.click('#makers'); await wait(900); await shot('08-makers'); await p.click('#closeSheet'); await p.click('#book'); await wait(900); await shot('09-book'); await p.click('#closeSheet');
await p.click('#goto'); await wait(4200); await shot('10-far'); await p.click('#lapse'); await wait(5000); await shot('11-lapse'); await wait(9000); await shot('12-lapse'); await p.click('#goto'); await wait(1500); await shot('13-stopped');
await p.mouse.click(+w * .5 + 30, +h * .45); await wait(4500); await shot('14-tapped-window'); await p.click('#sound').catch(e => console.log('sound', e.message.slice(0, 100))); await wait(600); await shot('15-sound');
await b.close(); srv.close();
