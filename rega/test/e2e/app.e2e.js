// בדיקות מקצה לקצה: האפליקציה האמיתית ב-Chromium, עם גשר אנדרואיד מדומה.
// הרצה: npm run e2e  (צריך Playwright עם Chromium)
'use strict';
const { chromium } = require('playwright');
const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');

const URL = pathToFileURL(path.join(__dirname, '..', '..', 'index.html')).href;

// RegaNative מזויף שמתנהג כמו הגשר ב-Java: מחרוזות JSON, קריאות סינכרוניות.
function mockBridge(opts) {
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const d = new Date();
  const today = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  let data = opts.data ? JSON.stringify(opts.data) : null;
  let guard = !!opts.guard;
  let launch = opts.launch || {};
  let targets = ['com.instagram.android'];
  const calls = (window.__calls = []);
  const rec = (name, args) => calls.push([name].concat(args));
  window.__mock = {
    setGuard(v) { guard = v; },
    data() { return data ? JSON.parse(data) : null; },
  };
  window.RegaNative = {
    info: () => JSON.stringify({ version: '1.0', guard, passUntil: 0, targets, night: !!opts.night, sdk: 34 }),
    launchInfo: () => JSON.stringify(launch),
    stats: () => JSON.stringify(opts.todayMs != null ? { [today]: { ms: opts.todayMs, opens: 1, scrolls: 40, intercepts: 2 } } : {}),
    load: () => data,
    save: (k, v) => { data = v; rec('save', [k]); return true; },
    allow: (m, p) => rec('allow', [m, p]),
    setPass: (m) => rec('setPass', [m]),
    goHome: () => rec('goHome', []),
    openAccessibilitySettings: () => rec('openAccessibilitySettings', []),
    openAppInfo: () => rec('openAppInfo', []),
    setTargets: (csv) => { targets = csv.split(','); rec('setTargets', [csv]); },
    installed: (csv) => JSON.stringify(csv.split(',').filter((p) => p === 'com.instagram.android' || p === 'com.zhiliaoapp.musically')),
    share: (t) => rec('share', [t.length]),
    vibrate: (ms) => rec('vibrate', [ms]),
    openApp: (p) => rec('openApp', [p]),
  };
}

const onboarded = (extra) => ({
  v: 1,
  profile: Object.assign({ name: '', why: 'יותר זמן לקרוא', sessionMin: 10, budget: 30, baseDelay: 5, quietOn: false,
    quietFrom: '23:00', quietTo: '07:00', startKey: null, onboarded: true, theme: 'auto' }, extra || {}),
  events: [], program: { startKey: null, done: {} }, alts: { custom: [], hidden: [], favs: [] }, plans: [], apps: ['com.instagram.android'],
});

let browser;
const results = [];

async function open(opts, hash) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, locale: 'he-IL' });
  const errors = [];
  if (opts) await ctx.addInitScript(mockBridge, opts);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL + (hash || ''));
  await page.waitForTimeout(300);
  page.calls = () => page.evaluate(() => window.__calls);
  page.saved = () => page.evaluate(() => window.__mock.data());
  page.errors = errors;
  page.done = async () => { assert.deepStrictEqual(errors, [], 'page errors'); await ctx.close(); };
  return page;
}

async function test(name, fn) {
  try { await fn(); results.push(['ok', name]); }
  catch (e) { results.push(['FAIL', name, e.message.split('\n').slice(0, 4).join(' | ')]); }
}

(async () => {
  browser = await chromium.launch();

  await test('אנדרואיד: ההיכרות מפעילה את השומר ושומרת את האפליקציות לעצירה', async () => {
    const p = await open({ launch: {} });
    for (let i = 0; i < 3; i++) await p.click('[data-act="ob-next"]');
    await p.getByText('השומר עדיין כבוי.').waitFor();
    await p.click('.onb [data-act="guard-on"]');
    assert.ok((await p.calls()).some((c) => c[0] === 'openAccessibilitySettings'));
    await p.evaluate(() => { window.__mock.setGuard(true); window.Rega.onResume(); });
    await p.getByText('השומר פעיל.').waitFor();
    await p.click('[data-act="ob-done"]');
    assert.ok((await p.calls()).some((c) => c[0] === 'setTargets' && c[1] === 'com.instagram.android'));
    assert.strictEqual((await p.saved()).profile.onboarded, true);
    await p.done();
  });

  await test('מסך העצירה: ויתור, ואז סגירה חוזרת למסך הבית של הטלפון', async () => {
    const p = await open({ data: onboarded(), launch: { mode: 'pause', pkg: 'com.instagram.android', label: 'Instagram' } });
    await p.getByText('פתיחה ראשונה של Instagram היום').waitFor();
    await p.click('[data-act="pz-skip"]');
    await p.getByText('בחירה טובה.').waitFor();
    const ev = (await p.saved()).events[0];
    assert.strictEqual(ev.decision, 'skip');
    assert.strictEqual(ev.src, 'native');
    await p.click('[data-act="pz-close"]');
    assert.ok((await p.calls()).some((c) => c[0] === 'goHome'));
    await p.done();
  });

  await test('מסך העצירה: אחרי ההשהיה, כניסה ל-5 דקות מבקשת מהטלפון אישור כניסה', async () => {
    const p = await open({ data: onboarded(), launch: { mode: 'pause', pkg: 'com.instagram.android', label: 'Instagram' } });
    assert.ok(await p.isDisabled('#pz-go'), 'the enter button starts disabled');
    await p.waitForSelector('#pz-go:not([disabled])', { timeout: 9000 });
    await p.click('#pz-go');
    await p.click('[data-act="pz-reason"][data-id="boredom"]');
    await p.click('[data-act="pz-min"][data-min="5"]');
    const allow = (await p.calls()).find((c) => c[0] === 'allow');
    assert.deepStrictEqual(allow, ['allow', 5, 'com.instagram.android']);
    const ev = (await p.saved()).events[0];
    assert.strictEqual(ev.decision, 'open');
    assert.strictEqual(ev.minutes, 5);
    assert.strictEqual(ev.reason, 'boredom');
    await p.done();
  });

  await test('שעות שקטות: כניסה רק בלחיצה ארוכה', async () => {
    const p = await open({ data: onboarded({ quietOn: true, quietFrom: '00:00', quietTo: '23:59' }), launch: { mode: 'pause', pkg: 'com.instagram.android', label: 'Instagram' } });
    await p.waitForSelector('#pz-go:not([disabled])', { timeout: 15000 });
    await p.click('#pz-go');
    await p.click('[data-act="pz-min"][data-min="2"]');
    assert.ok(!(await p.calls()).some((c) => c[0] === 'allow'), 'a tap is not enough');
    const box = await p.locator('#pz-hold').boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.waitForTimeout(2300);
    await p.mouse.up();
    assert.deepStrictEqual((await p.calls()).find((c) => c[0] === 'allow'), ['allow', 2, 'com.instagram.android']);
    await p.done();
  });

  await test('הזמן נגמר: מציג את הדקות מהטלפון, ו"סיימתי" יוצא', async () => {
    const p = await open({ data: onboarded(), todayMs: 12 * 60000 + 5000, launch: { mode: 'timeup', pkg: 'com.instagram.android', label: 'Instagram' } });
    await p.getByText('הזמן שבחרת נגמר').waitFor();
    await p.getByText("היום: 12 מתוך 30 דק'").waitFor();
    await p.click('[data-act="tu-stop"]');
    const ev = (await p.saved()).events.find((e) => e.type === 'timeup');
    assert.strictEqual(ev.decision, 'stop');
    await p.click('[data-act="pz-close"]');
    assert.ok((await p.calls()).some((c) => c[0] === 'goHome'));
    await p.done();
  });

  await test('מקש חזרה במסך העצירה: נרשם ויתור ויוצאים', async () => {
    const p = await open({ data: onboarded(), launch: { mode: 'pause', pkg: 'com.instagram.android', label: 'Instagram' } });
    await p.evaluate(() => window.Rega.flows.back());
    assert.ok((await p.calls()).some((c) => c[0] === 'goHome'));
    assert.strictEqual((await p.saved()).events[0].decision, 'skip');
    await p.done();
  });

  await test('פתיחה חוזרת של מסך העצירה מתחילה עצירה חדשה', async () => {
    const p = await open({ data: onboarded(), launch: { mode: 'pause', pkg: 'com.instagram.android', label: 'Instagram' } });
    await p.click('[data-act="pz-skip"]');
    await p.getByText('בחירה טובה.').waitFor();
    await p.evaluate(() => window.Rega.onLaunch());
    await p.getByText('פתיחה שנייה של Instagram היום').waitFor();
    await p.done();
  });

  await test('אפליקציה: מקש חזרה עובר למסך הבית, ומשם יוצא', async () => {
    const p = await open({ data: onboarded(), launch: {} }, '#insights');
    assert.strictEqual(await p.evaluate(() => window.Rega.onBack()), true);
    await p.waitForTimeout(100);
    assert.strictEqual(await p.evaluate(() => location.hash), '#home');
    assert.strictEqual(await p.evaluate(() => window.Rega.onBack()), false);
    await p.done();
  });

  await test('מצב כהה של הטלפון עובר לאפליקציה', async () => {
    const p = await open({ data: onboarded(), launch: {}, night: true });
    assert.strictEqual(await p.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
    await p.done();
  });

  await test('הגדרות: סימון TikTok מעדכן את השומר', async () => {
    const p = await open({ data: onboarded(), launch: {}, guard: true }, '#prefs');
    await p.getByText('פעיל. רגע עוצר את האפליקציות שמסומנות כאן.').waitFor();
    await p.check('[data-pf-app="com.zhiliaoapp.musically"]');
    const call = (await p.calls()).filter((c) => c[0] === 'setTargets').pop();
    assert.strictEqual(call[1], 'com.instagram.android,com.zhiliaoapp.musically');
    await p.done();
  });

  await test('דפדפן (בלי אנדרואיד): כניסה מציגה קישור לאינסטגרם', async () => {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    await ctx.addInitScript((s) => localStorage.setItem('rega.v1', s), JSON.stringify(onboarded()));
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(URL + '#pause');
    await p.waitForSelector('#pz-go:not([disabled])', { timeout: 9000 });
    await p.click('#pz-go');
    await p.click('[data-act="pz-min"][data-min="10"]');
    const href = await p.getAttribute('a.btn.sun', 'href');
    assert.ok(/instagram/.test(href), href);
    const st = JSON.parse(await p.evaluate(() => localStorage.getItem('rega.v1')));
    assert.strictEqual(st.events[0].minutes, 10);
    assert.deepStrictEqual(errors, []);
    await ctx.close();
  });

  await browser.close();
  for (const r of results) console.log(r[0] === 'ok' ? 'ok  ' : 'FAIL', r[1], r[2] ? '\n     ' + r[2] : '');
  const failed = results.filter((r) => r[0] !== 'ok').length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
