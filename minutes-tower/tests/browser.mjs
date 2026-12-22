// What the page tests share: a small file server, a browser that draws in software, and a page that notes what it showed.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../site'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', woff2: 'font/woff2' };
export const net = { slow: 0 };                         // milliseconds that every story file takes to arrive
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); setTimeout(() => fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }), /hours/.test(q.url) ? net.slow : 0); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; export const check = (ok, what, got) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : JSON.stringify(got)); };
export const open = async (q, opt = {}) => { const p = await b.newPage({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 1, timezoneId: 'Asia/Jerusalem', locale: 'he-IL', ...opt });
  await p.addInitScript(() => { window.__seen = []; addEventListener('DOMContentLoaded', () => new MutationObserver(() => window.__seen.push(document.body.dataset.view)).observe(document.body, { attributes: true, attributeFilter: ['data-view'] })); });
  p.on('pageerror', e => { bad++; console.log('FAIL page error', String(e).slice(0, 200)); }); await p.goto(`http://localhost:${srv.address().port}/?dev=1&${q}`); await p.waitForFunction(() => window.tower && window.tower.S && window.__frames > 1, null, { timeout: 40000 }); return p; };
export const state = p => p.evaluate(() => { const S = window.tower.S; return { view: document.body.dataset.view, pos: S.posTo ?? S.pos, open: S.open, away: S.away, knows: S.knows, zoom: S.zoom, door: document.getElementById('door').textContent, story: document.getElementById('story').textContent, hint: document.getElementById('hint').textContent, goto: document.getElementById('goto').textContent, focus: document.activeElement.id || document.activeElement.tagName }; });
export const until = (p, f, ms = 25000) => p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);
// Three at a time, so that a slow machine is not asked for more than it can draw.
export async function runAll(todo, side = 3) { await Promise.all(Array.from({ length: side }, async () => { while (todo.length) await todo.shift()(); })); await b.close(); srv.close(); console.log(bad ? `${bad} problems` : 'all good'); process.exit(bad ? 1 : 0); }
