// Contact sheet of prop drawings: large, then at phone size on a light and a dark wall, with a head for scale.
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const root = new URL('..', import.meta.url).pathname;
const all = JSON.parse(readFileSync(root + 'props/props.json')); const meta = { ...all.props, ...all.specials };
const ids = process.argv.slice(2);
const list = ids.length ? ids : Object.keys(meta);
const dir = '/tmp/claude-0/s/432748465220/scratchpad/preview'; mkdirSync(dir, { recursive: true });
const cell = id => {
  const file = `${root}props/svg/${id}.svg`;
  if (!existsSync(file)) return `<div class=c><b>${id}</b><i>missing</i></div>`;
  const place = meta[id][2], svg = readFileSync(file, 'utf8').replace(/<\?xml[^>]*>/, '');
  const vb = (svg.match(/viewBox="([^"]+)"/) || [, '0 0 200 200'])[1].split(' ').map(Number);
  const at = (w) => svg.replace(/<svg /, `<svg width="${w * vb[2] / 200}" height="${w * vb[3] / 200}" `);
  const grip = (svg.match(/data-grip="([^"]+)"/) || [, ''])[1].split(' ').filter(Boolean).map(p => p.split(',').map(Number));
  const big = vb[3] > 200 ? 108 : 190;
  const dots = grip.map(([x, y]) => `<u style="left:${x * big / 200 - big * .075}px;top:${y * big / 200 - big * .075}px;width:${big * .15}px;height:${big * .15}px"></u>`).join('');
  return `<div class=c><b>${id}</b><small>${place}</small><div class=big>${at(big)}${dots}</div>
    <div class=row><span class=l>${at(76)}<em></em></span><span class=d>${at(76)}<em></em></span></div></div>`;
};
const html = `<style>body{margin:0;background:#e9e2d2;font:13px sans-serif;display:grid;grid-template-columns:repeat(6,230px);gap:10px;padding:10px;width:1430px}
.c{background:#f3ead6;padding:8px;position:relative}.c b{font-size:14px}.c small{color:#777;margin-left:6px}.big{position:relative;width:max-content;margin:4px auto}.big u{position:absolute;border:2px dashed #d3493f;border-radius:50%;box-sizing:border-box}
.row{display:flex;gap:6px}.row span{flex:1;height:112px;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;position:relative}.l{background:#efdcc0}.d{background:#34466a}
em{width:30px;height:42px;border-radius:46%;background:#d9a57c;display:block;margin-left:2px}</style>${list.map(cell).join('')}`;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1450, height: 400 }, deviceScaleFactor: 1 });
await p.setContent(html); const out = `${dir}/props-${list[0]}-${list.length}.png`;
await p.screenshot({ path: out, fullPage: true }); await b.close(); console.log(out);
