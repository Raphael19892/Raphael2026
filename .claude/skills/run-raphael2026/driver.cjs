#!/usr/bin/env node
// Drives Block Jumper (index.html) in headless Chromium. Reads one command per line on stdin.
// Usage: node driver.cjs [--mobile] [--shots DIR] <<< $'state\nss start'
// The page's clock is frozen: game time moves only on `step N` (N physics steps, 60 = 1 second),
// so the same commands always give the same result. Exits 1 if a command, expect or the page fails.
const fs = require('fs'), path = require('path'), readline = require('readline');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const mobile = args.includes('--mobile');
const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : '/tmp/shots';
const html = path.resolve(__dirname, '../../../index.html');
const KEYS = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space' };
const URL = 'http://block-jumper.test/';

(async () => {
  // The page keeps its Game instance private. Expose it in the served copy only; index.html is untouched.
  const src = fs.readFileSync(html, 'utf8');
  const served = src.replace('new Game("game");', 'window.__game = new Game("game");');
  if (served === src) throw new Error('`new Game("game");` not found in index.html: update the hook in driver.cjs');
  fs.mkdirSync(shots, { recursive: true });

  const browser = await chromium.launch();
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 900, height: 700 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.route(URL, r => r.fulfill({ body: served, contentType: 'text/html; charset=utf-8' }));
  await page.route('**/favicon.ico', r => r.fulfill({ status: 204 }));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(URL);
  await page.waitForFunction(() => window.__game, null, { polling: 50 });
  await page.evaluate(() => {
    const g = window.__game, update = g.update.bind(g);
    window.__steps = 0;
    g.update = dt => { window.__steps++; update(dt); };
  });

  const state = () => page.evaluate(() => {
    const g = window.__game, r = Math.round;
    return { state: g.state, score: g.score, steps: window.__steps, onGround: g.player.onGround,
      player: [r(g.player.x), r(g.player.y)], enemies: g.enemies.map(e => [r(e.x), r(e.y)]) };
  });
  const button = async (name, type) =>
    page.locator(`#touch-controls [data-btn="${name}"]`).dispatchEvent(type, { bubbles: true });
  const key = n => KEYS[n] || (() => { throw new Error(`unknown input "${n}" (left, right, jump)`); })();

  const cmds = {
    state: async () => console.log(JSON.stringify(await state())),
    hold: async n => { key(n); await (mobile ? button(n, 'pointerdown') : page.keyboard.down(key(n))); },
    release: async n => { key(n); await (mobile ? button(n, 'pointerup') : page.keyboard.up(key(n))); },
    step: async n => {
      const goal = (await state()).steps + Number(n);
      // updates stop once the game is won or lost, so stop there too
      for (;;) { const s = await state(); if (s.steps >= goal || s.state !== 'playing') break; await page.clock.runFor(16); }
      await page.clock.runFor(16); // draw the final state
    },
    restart: async () => { await (mobile ? page.locator('#game').dispatchEvent('pointerdown') : page.keyboard.press('KeyR')); await page.clock.runFor(16); },
    ss: async (n = 'shot') => { const f = path.join(shots, `${n}.png`); await page.screenshot({ path: f }); console.log(f); },
    expect: async (k, v) => { const s = await state(); if (String(s[k]) !== v) throw new Error(`expected ${k}=${v}, got ${JSON.stringify(s)}`); console.log(`ok ${k}=${v}`); },
    eval: async (...js) => console.log(JSON.stringify(await page.evaluate(js.join(' ')))),
  };

  let failed = false;
  for await (const raw of readline.createInterface({ input: process.stdin })) {
    const line = raw.replace(/(^|\s)#.*$/, '').trim();
    if (!line) continue;
    const [c, ...a] = line.split(/\s+/);
    try { if (!Object.hasOwn(cmds, c)) throw new Error(`unknown command; use ${Object.keys(cmds).join(', ')}`); await cmds[c](...a); }
    catch (e) { console.error(`FAIL ${line}: ${e.message}`); failed = true; break; }
  }
  if (errors.length) { console.error('PAGE ERRORS', errors); failed = true; }
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
