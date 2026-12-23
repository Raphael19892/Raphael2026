// What a reader does in the app, in a real browser, against a server on port 8123.
// node check-ui.js [words of the test names]
const {chromium} = require('playwright');
const U = 'http://localhost:8123/', only = process.argv.slice(2).join(' ');
let bad = 0, browser;
const say = [];
const ok = (name, pass, more = '') => { if (!pass) bad++; say.push(`${pass ? 'ok  ' : 'FAIL'} ${name} ${more}`); };

// What the page may be given on claude.ai, played by the test: answers, a voice, a private store.
const CLAUDE = o => {
  const log = window.calls = {ask: [], said: [], stop: 0, wrote: []}, wait = ms => new Promise(r => setTimeout(r, ms));
  const docs = {}, subs = [];
  Object.entries(o.docs || {}).forEach(([k, v]) => { docs[k] = v; });
  const snap = (id, type) => ({type, doc: {id, exists: true, data: () => Object.freeze({...docs[id]}), metadata: {hasPendingWrites: false}}});
  const tell = ch => subs.forEach(f => f({docChanges: () => ch, metadata: {fromCache: false}}));
  window.remote = (id, v) => { const type = !v ? 'removed' : id in docs ? 'modified' : 'added', c = snap(id, type); if (v) docs[id] = v; else delete docs[id]; tell([v ? snap(id, type) : c]); };
  let state = 'idle', onState = () => {}, onLine = () => {}, end;
  const to = (s, reason) => { state = s; onState({state: s, reason}); };
  const caps = {
    sample: async (q, {onText, signal} = {}) => {
      log.ask.push(q);
      if (window.refuse) throw Object.assign(Error('x'), {code: window.refuse});
      await wait(30); signal?.throwIfAborted(); onText?.({text: 'תשובה', delta: 'תשובה'});
      await wait(30); signal?.throwIfAborted(); return {text: 'תשובה <b>מלאה</b>', truncated: false};
    },
    user: {id: async () => 'u1'},
    db: {collection: path => ({
      doc: id => ({set: async v => { log.wrote.push([path, id, v]); await wait(10); if (window.full) throw Object.assign(Error('x'), {code: 'quota_exceeded'}); docs[id] = v; }, delete: async () => { log.wrote.push([path, id, null]); delete docs[id]; }}),
      onSnapshot: f => { subs.push(f); setTimeout(() => f({docChanges: () => Object.keys(docs).map(id => snap(id, 'added')), metadata: {fromCache: false}}), 40); return () => {}; },
    })},
    tts: {
      active: () => state !== 'idle', onState: f => { onState = f; }, onLine: f => { onLine = f; },
      stop: async () => { log.stop++; to('idle', 'stopped'); end?.(Object.assign(Error('x'), {code: 'stopped'})); },
      speak: async (L, opt) => { log.said.push([L, opt]); to('starting'); await wait(20); to('speaking'); onLine({line: 0, id: L[0].id}); await wait(120); if (state !== 'idle') onLine({line: 1, id: L[1].id}); return new Promise((_, no) => { end = no; }); },
    },
  };
  window.claude = {use: async n => (o.none || []).includes(n) ? null : caps[n] ?? null};
};

async function open(hash, {w = 390, h = 844, claude, keep, ...o} = {}) {
  const c = await browser.newContext({viewport: {width: w, height: h}, hasTouch: w < 800, ...o}), p = await c.newPage();
  p.setDefaultTimeout(9000);
  p.on('pageerror', e => ok('no script error', false, `#${hash}: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error' && !p.quiet) ok('no error in the console', false, `#${hash}: ${m.text().slice(0, 160)}`); });
  if (claude) await p.addInitScript(CLAUDE, claude === true ? {} : claude);
  if (keep) await p.addInitScript(s => { if (!localStorage.getItem('shulchan')) localStorage.setItem('shulchan', JSON.stringify(s)); }, keep);
  await p.goto(U + (hash ? '#' + hash : ''));
  await ready(p, hash || 'home');
  return p;
}
const ready = (p, hash) => p.waitForFunction(h => document.body.dataset.ready === h, hash);
const go = async (p, hash) => { await p.evaluate(h => { location.hash = h; }, hash); await ready(p, hash); };
const text = (p, s) => p.$eval(s, e => e.textContent);
const until = (p, f, a) => p.waitForFunction(f, a).then(() => true, () => false);
const ls = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), k);

const T = {
  async 'every screen opens and fits'() {
    const V = ['home', 'diffs', 'diffs-now', 'diffs-map', 'diffs-quiz', 'find', 'bic', 'bic-3-7', 'about', '1', '31-tur', '31-daf', '31-2-mb-7', '31-by-4', '314-now-2', '695', '551', '697-daf'];
    await Promise.all([360, 700, 1060, 1440].map(async w => {
      const p = await open('home', {w, h: 860});
      for (const v of V) {
        await go(p, v);
        const r = await p.evaluate(() => {
          const W = document.documentElement.clientWidth, out = [...document.querySelectorAll('#view *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > W + 1 || b.left < -1) && !e.closest('#pages,.books,.chips,.sr,svg'); });
          return {wide: document.documentElement.scrollWidth > W, out: out.slice(0, 2).map(e => e.outerHTML.slice(0, 90)), h1: document.querySelectorAll('#view h1').length};
        });
        ok(`${w} #${v}`, !r.wide && !r.out.length && r.h1 === 1, r.wide || r.out.length || r.h1 !== 1 ? JSON.stringify(r) : '');
      }
    }));
  },
  async 'cloth'() {
    const p = await open('31', {keep: {who: 'b'}});
    const state = () => p.$$eval('.cloth', a => a.map(d => d.open)), lift = () => text(p, '#lift');
    ok('the cloth lies on the table', (await state()).every(Boolean) && await lift() === 'להרים את המפה');
    await p.click('#lift');
    ok('lifted', !(await state()).some(Boolean) && await lift() === 'לפרוס את המפה' && await p.$eval('.r', e => getComputedStyle(e).display).catch(() => 'none') === 'none');
    await p.click('.cloth summary');
    ok('one gloss opens alone', (await state()).filter(Boolean).length === 1);
    const s = await open('31', {keep: {who: 's'}});
    ok('Sephardim start with it folded', !(await s.$$eval('.cloth', a => a.map(d => d.open))).some(Boolean));
  },
  async 'commentaries on a phone'() {
    const p = await open('31', {keep: {who: 's'}});
    ok('closed at first', !await p.$eval('#notes', d => d.open));
    await p.click('[data-more="1"]');
    ok('opens on Kaf HaChaim for Sephardim', await p.$eval('#notes', d => d.matches(':modal')) && await text(p, '.books [aria-selected=true]').then(t => t.startsWith('כף החיים')) && await until(p, () => document.querySelectorAll('.nb .note').length > 0));
    await p.click('[data-b="mb"]');
    ok('another book', await until(p, () => /ויו"ט/.test(document.querySelector('.nb').textContent)) && (await ls(p, 'shulchan')).book === 'mb');
    await p.click('[data-go="1"]');
    ok('next seif', await until(p, () => document.querySelector('#notes-h').textContent === 'סעיף ב׳') && await p.$eval('[data-go="1"]', b => b.disabled));
    await p.click('.x2');
    ok('closed, the button has the focus again', await p.evaluate(() => !document.querySelector('#notes').open && document.activeElement.matches('[data-more="1"]')));
    await p.click('.m[data-i="3"]');
    ok('a letter in the text opens its note', await until(p, () => document.querySelector('.note.on')?.dataset.i === '3'));
    await p.keyboard.press('Escape');
    ok('Escape closes', await until(p, () => !document.querySelector('#notes').open));
  },
  async 'commentaries on a wide screen'() {
    const p = await open('55', {w: 1240, h: 900, keep: {who: 'a'}});
    const top = () => p.$eval('#notes', e => Math.round(e.getBoundingClientRect().top));
    ok('beside the text from the top', await top() === 57, await top());
    await p.evaluate(() => document.querySelector('#s-7').scrollIntoView());
    ok('follows the seif', await until(p, () => /סעיף [ז-ח]׳/.test(document.querySelector('#notes-h').textContent)), await text(p, '#notes-h'));
    ok('stays in view', await top() === 57, await top());
    await p.focus('.books [aria-selected=true]'); await p.keyboard.press('ArrowLeft');
    ok('arrow keys move between books', await until(p, () => document.activeElement.dataset.b === 'bh'));
    await p.setViewportSize({width: 700, height: 900});
    ok('narrowing the window closes it', await until(p, () => !document.querySelector('#notes').open));
  },
  async 'copy with the source'() {
    const p = await open('31', {permissions: ['clipboard-read', 'clipboard-write']}), clip = () => p.evaluate(() => navigator.clipboard.readText());
    await p.click('[data-copy="2"]'); await until(p, () => /הועתק/.test(document.querySelector('#msg').textContent));
    let t = await clip();
    ok('a seif', /^בחוה"מ/.test(t) && /\nהרמ״א: וי"א/.test(t) && !/[{}]/.test(t) && t.endsWith('שולחן ערוך אורח חיים, סימן ל״א סעיף ב׳'), JSON.stringify(t.slice(-60)));
    await p.click('.diff .cp'); await p.waitForTimeout(100); t = await clip();
    ok('a difference', /^תפילין בחול המועד\nספרדים: .+\nאשכנזים: .+\nשולחן ערוך אורח חיים, סימן ל״א סעיף ב׳$/.test(t), t);
    await go(p, 'home'); await p.click('#share'); await p.waitForTimeout(100); t = await clip();
    ok('the question of the day', /\?\n\nהמחבר: .+\n\nהרמ״א: /.test(t) && /סעיף/.test(t));
    await go(p, 'diffs'); await p.click('.diff .cp'); await p.waitForTimeout(100);
    ok('from the list', /סימן א׳ סעיף ה׳$/.test(await clip()), await clip());
    await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(Error('no')); });
    await p.click('.diff:nth-of-type(2) .cp'); await p.waitForTimeout(100);
    ok('refused: the old way', /הועתק/.test(await text(p, '#msg')));
  },
  async 'learned, bookmark and note in this browser'() {
    const p = await open('12');
    await p.click('#star'); await p.click('#pen'); await p.fill('#memo-t', 'לשאול את <הרב>'); await p.waitForTimeout(500);
    await p.click('#done');
    ok('marked', await p.getAttribute('#done', 'aria-pressed') === 'true' && /סימן אחד|1/.test(await text(p, '#msg')));
    await p.reload(); await ready(p, '12');
    ok('kept after a reload', await p.getAttribute('#star', 'aria-pressed') === 'true' && await p.inputValue('#memo-t') === 'לשאול את <הרב>' && await p.isVisible('#memo-t'));
    await go(p, 'home');
    ok('on the first page', /למדתם סימן אחד מתוך 697/.test(await text(p, '#next')) && /לשאול את <הרב>/.test(await text(p, '#kept')));
    await go(p, '12'); await p.click('#open');
    ok('a tick in the picker', await p.$eval('#pick [aria-current]', a => !!a.querySelector('[aria-label=נלמד]')));
    await p.keyboard.press('Escape'); await p.click('#done'); await p.click('#star'); await p.fill('#memo-t', ''); await p.waitForTimeout(500);
    ok('nothing is left of it', JSON.stringify(await ls(p, 'shulchan-mine')).replace(/"wait":1/, '') === '{"12":{}}', JSON.stringify(await ls(p, 'shulchan-mine')));
  },
  async 'learning pace'() {
    const day = n => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4 - n * 864e5).toISOString().slice(0, 10), M = {};
    for (let i = 0; i < 12; i++) M[i + 1] = {done: day(i % 8 === 7 ? 9 : i % 8)};
    const p = await open('about'); await p.evaluate(m => localStorage.setItem('shulchan-mine', JSON.stringify(m)), M); await p.reload(); await ready(p, 'about'); await go(p, 'home');
    const t = await text(p, '#next .soft');
    ok('days in a row and the end', /למדתם 12 סימנים מתוך 697\. 7 ימים ברצף\. בקצב הזה תסיימו ב[א-ת׳״ ]+ תש/.test(t), t);
  },
  async 'private store'() {
    const p = await open('12', {claude: {docs: {s5: {done: '2026-01-01', star: 1}, s12: {note: 'מהטלפון'}}}});
    ok('what another device saved', await until(p, () => /"5":\{"done":"2026-01-01"/.test(localStorage.getItem('shulchan-mine'))));
    await p.click('#done');
    ok('written to my own place', await until(p, () => calls.wrote.length) && await p.evaluate(() => { const [path, id, v] = calls.wrote[0]; return path === 'data/users/u1' && id === 's12' && v.done && v.note === 'מהטלפון' && !('wait' in v); }), JSON.stringify(await p.evaluate(() => calls.wrote)));
    ok('confirmed', await until(p, () => !/wait/.test(localStorage.getItem('shulchan-mine'))));
    await p.evaluate(() => remote('s5', null));
    ok('removed elsewhere', await until(p, () => !JSON.parse(localStorage.getItem('shulchan-mine'))[5]));
    await go(p, 'home'); await p.evaluate(() => remote('s20', {star: 1}));
    ok('the first page follows', await until(p, () => /כ׳/.test(document.querySelector('#kept').textContent)));
    const q = await open('12', {claude: true}); await q.evaluate(() => { window.full = 1; }); await q.click('#star');
    ok('a full store is told', await until(q, () => /מלא/.test(document.querySelector('#msg').textContent)) && (await ls(q, 'shulchan-mine'))[12].star === 1);
  },
  async 'asking about a siman'() {
    const p = await open('31', {claude: true});
    await p.waitForSelector('#ask form');
    await p.fill('#q', 'ומה בחול המועד?'); await p.reload(); await ready(p, '31'); await p.waitForSelector('#ask form');
    ok('the draft is kept', await p.inputValue('#q') === 'ומה בחול המועד?');
    await p.click('#ask form .btn');
    ok('answered as plain text', await until(p, () => document.querySelector('.answer p')?.textContent === 'תשובה <b>מלאה</b>'));
    const s = await p.evaluate(() => calls.ask[0]);
    ok('with the siman, both poskim and the question', /ומה בחול המועד\?/.test(s) && /שימי חוה"מ גם הם אות/.test(s) && /משנה ברורה \(פוסק אשכנזי\):\nסעיף/.test(s) && /כף החיים \(פוסק ספרדי\):\nסעיף/.test(s) && !/\{\d/.test(s), s.length);
    await p.click('.ideas .btn');
    ok('a ready question', await until(p, () => calls.ask.length === 2) && await until(p, () => /מלאה/.test(document.querySelector('.answer p').textContent)));
    await p.evaluate(() => { window.refuse = 'rate_limited'; }); await p.click('.ideas .btn');
    ok('too many', await until(p, () => /כמה דקות/.test(document.querySelector('.answer p').textContent)));
    await p.evaluate(() => { window.refuse = 'not_granted'; }); await p.click('.ideas .btn');
    ok('refused: it goes away', await until(p, () => !document.querySelector('#ask').children.length));
    const q = await open('31', {claude: {none: ['sample', 'tts', 'db']}}); await q.waitForTimeout(200);
    ok('hidden where it is not offered', !await q.isVisible('#ask') && !await q.isVisible('#hear'));
  },
  async 'reading aloud'() {
    const p = await open('31', {claude: true});
    await p.waitForSelector('#hear:not([hidden])'); await p.click('#hear');
    ok('speaks the explanation in Hebrew', await until(p, () => calls.said.length) && await p.evaluate(() => { const [L, o] = calls.said[0]; return o.language === 'he' && L.length >= 5 && /^התפילין הן אות בין ישראל להשם/.test(L[0].text) && L.every(x => x.text && !/[״׳"]|סעיף/.test(x.text.replace(/׳/g, ''))); }), JSON.stringify(await p.evaluate(() => calls.said[0][0].map(x => x.text.slice(0, 40)))));
    ok('marks the line', await until(p, () => document.querySelector('.saying')?.matches('.rules li')) && await text(p, '#hear') === 'לעצור');
    await p.click('#hear');
    ok('stops', await until(p, () => !document.querySelector('.saying') && document.querySelector('#hear').textContent === 'להקשיב') && await p.evaluate(() => calls.stop) === 1);
    await p.click('#hear'); await until(p, () => document.querySelector('.saying')); await go(p, '32');
    ok('stops on leaving', await p.evaluate(() => calls.stop) === 2);
  },
  async 'choosing a siman'() {
    const p = await open('31'), names = () => p.$$eval('#pick li b', a => a.map(e => e.textContent));
    await p.click('#open');
    ok('opens at the current one', await p.$eval('#pick [aria-current]', a => { const r = a.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }));
    for (const [q, n] of [['695', 'תרצ״ה'], ['תרצה', 'תרצ״ה'], ['ל"א', 'ל״א'], ['טו', 'ט״ו']]) { await p.fill('#pick-q', q); ok('by ' + q, (await names())[0] === n, (await names()).slice(0, 4)); }
    await p.fill('#pick-q', 'סוכה'); ok('by a word', (await names()).length > 5);
    await p.fill('#pick-q', 'זזזז'); ok('nothing', /אין סימן כזה/.test(await text(p, '#pick .list')));
    await p.fill('#pick-q', '263'); await p.keyboard.press('Enter'); await ready(p, '263');
    ok('Enter goes there', /רס״ג/.test(await text(p, 'h1')) && !await p.$eval('#pick', d => d.open));
  },
  async 'settings'() {
    const p = await open('31', {keep: {who: 'b'}});
    await p.click('#who'); await p.check('[name=who][value=s]'); await p.check('[name=size][value="1.4"]'); await p.check('[name=rashi]');
    ok('letters grow at once', await p.evaluate(() => document.documentElement.style.getPropertyValue('--k')) === '1.4' && await p.$eval('body', b => b.classList.contains('rashi')));
    await p.click('#set .btn.main');
    ok('the custom changes the page', await until(p, () => [...document.querySelectorAll('.cloth')].every(d => !d.open)) && /ספרדים/.test(await text(p, '#who')));
    await p.reload(); await ready(p, '31');
    ok('remembered', /ספרדים/.test(await text(p, '#who')) && (await ls(p, 'shulchan')).size === 1.4);
    ok('no overflow with large letters', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await go(p, 'home'); await p.click('[data-who=a]');
    ok('the question on the first page', /אשכנזים/.test(await text(p, '#who')));
  },
  async 'search'() {
    const p = await open('find');
    await p.fill('#fq', 'תפילין בחול המועד');
    ok('finds, abbreviations too', await until(p, () => document.querySelectorAll('.hits li').length > 8) && await p.$eval('.count', e => +e.textContent.match(/[\d,]+/)[0].replace(',', '')) > 45, await text(p, '.count'));
    await p.fill('#fq', 'חול המועד'); await until(p, () => +document.querySelector('.count')?.textContent.replace(',', '').match(/\d+/)[0] > 400);
    await until(p, () => document.querySelector('.hits[data-b=biur] mark'));
    await p.click('.chips [data-b=kh]');
    ok('one book', await until(p, () => document.querySelectorAll('.hits li').length === 20) && await p.$$eval('.hits', a => a.length) === 1);
    await p.click('.hits .btn');
    ok('more of it', await until(p, () => document.querySelectorAll('.hits li').length > 20));
    const first = await p.getAttribute('.hits a', 'href'); await p.click('.hits a'); await ready(p, first.slice(1));
    ok('opens the note with the words marked', await until(p, () => document.querySelector('.note.on mark')), first);
    await p.keyboard.press('Escape'); await go(p, 'find');
    ok('the search is still there', await p.inputValue('#fq') === 'חול המועד' && await until(p, () => document.querySelectorAll('.hits li').length));
    for (const [q, re] of [['ל״א', /סימן|תפילין בשבת/], ['זזזזז', /לא נמצא/]]) { await p.fill('#fq', q); await p.keyboard.press('Enter'); ok('for ' + q, await until(p, r => new RegExp(r).test(document.querySelector('.res').textContent), re.source)); }
    p.quiet = true; await p.route('**/data/find/*', r => r.abort()); await p.fill('#fq', 'סוכה'); await p.keyboard.press('Enter');
    ok('failure is told', await until(p, () => /לא נטען/.test(document.querySelector('.res').textContent)));
    await p.unroute('**/data/find/*'); await p.click('.res .btn');
    ok('and tried again', await until(p, () => document.querySelectorAll('.hits li').length > 3));
  },
  async 'differences'() {
    const p = await open('diffs'), n = () => p.$$eval('.all .diff', a => a.length);
    ok('forty at first', await n() === 40);
    await p.click('.all > .btn'); ok('more, with the focus on the first new one', await n() === 80 && await p.evaluate(() => [...document.querySelectorAll('.diff .to')].indexOf(document.activeElement)) === 40);
    await p.selectOption('.filt select', {label: 'הלכות חנוכה'}); ok('by topic', await n() > 3 && await n() < 30, await n());
    await p.fill('.filt input', 'כל אחד'); ok('and by word', await n() > 0 && await n() < 6, await n());
    await p.fill('.filt input', 'קקקק'); ok('none', /אין הבדל כזה/.test(await text(p, '.all')));
    await go(p, 'diffs-map');
    ok('697 cells', await p.$$eval('.cells a', a => a.length) === 697);
    const first = await text(p, '.tp b'); await p.click('[data-by=most]'); ok('sorted', await text(p, '.tp b') !== first);
    await go(p, 'diffs-quiz');
    for (let i = 0; i < 7; i++) { await p.click('.pair button'); await p.click('.after .btn.main'); }
    ok('a whole round of the quiz', /מתוך 7/.test(await text(p, '.body h2')));
  },
  async 'printed page'() {
    const p = await open('5-daf', {w: 1060, h: 900, keep: {vol: 'tur'}});
    const at = n => p.evaluate(n => document.getElementById('s' + n).getBoundingClientRect().top, n);
    const wrong = () => p.evaluate(() => [...document.querySelectorAll('.ln[data-w]')].filter(e => e.dataset.w && Math.abs(e.offsetWidth - e.dataset.w) > 2).length);
    ok('lines are justified', await wrong() === 0, await wrong());
    const a = await at(5); for (let i = 0; i < 3; i++) await p.click('#plus');
    ok('zoom keeps the place', Math.abs(await at(5) - a) < 200, [a, await at(5)].map(Math.round));
    for (let i = 0; i < 3; i++) await p.click('#minus');
    // the font's file of spaces and punctuation comes late
    await p.route('**/fonts/rashi-latin-400.woff2', async r => { await new Promise(f => setTimeout(f, 700)); await r.continue(); });
    await p.click('#rashi'); await until(p, () => document.body.classList.contains('rashi')); await p.waitForTimeout(1200);
    ok('justified in Rashi letters', await until(p, () => [...document.querySelectorAll('.ln[data-w]')].every(e => !e.dataset.w || Math.abs(e.offsetWidth - e.dataset.w) <= 2)), await wrong()); await p.click('#rashi'); await p.waitForTimeout(200);
    const y = await at(8); await p.mouse.move(500, 500); await p.mouse.wheel(0, y - 60);
    ok('follows the scroll', await until(p, () => location.hash === '#8-daf') && /ח׳/.test(await text(p, '#open')), await p.evaluate(() => location.hash));
    await p.click('[data-vol=sa]');
    ok('the other volume', await until(p, () => /כף החיים/.test(document.querySelector('#pages').textContent) && /סימן ח/.test(document.querySelector('.sh').textContent)));
    ok('justified there', await wrong() === 0, await wrong());
    const m = await open('113-daf', {w: 360, h: 700, keep: {vol: 'tur'}}), f = () => m.$eval('.wrap', e => 16 * e.offsetHeight / e.dataset.h), b = await f();
    await m.click('#plus'); await m.click('#plus');
    ok('large enough on a phone', await f() > 11 && await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${b.toFixed(1)} -> ${(await f()).toFixed(1)}px`);
  },
  async 'rulings of our own time'() {
    const p = await open('314', {keep: {who: 'a'}}), who = q => q.$$eval('.ruling', a => a.map(e => e.id + ' ' + e.querySelector('b').textContent));
    const order = await who(p), all = await p.evaluate(async () => (await fetch('data/now.json')).json());
    ok('on the page of the siman, the reader\'s side first', order.join() === 'now-2 חזון איש, פסיקה אשכנזית,now-1 ילקוט יוסף, פסיקה ספרדית', order);
    ok('each with its page', (await p.$$eval('.ruling .from', a => a.map(e => e.href))).every(h => /^https:\/\/www\.(yalkut\.info|etzion\.org\.il)\//.test(h)));
    ok('a way to the whole siman in Yalkut Yosef', /סימן שי״ד באתר ילקוט יוסף/.test(await text(p, '.out')) && /yalkut\.info\/2014/.test(await p.$eval('.out a', e => e.href)));
    ok('read aloud with the rest', await p.$$eval('.ruling [data-say]', a => a.length) === 4);
    await go(p, '313'); ok('or to its subject', /הלכות שבת באתר ילקוט יוסף/.test(await text(p, '.out')));
    await go(p, '380'); ok('nothing where there is nothing', !await p.$('.out,.ruling'));
    const s = await open('314', {keep: {who: 's'}}); ok('Sephardim: the other way round', /^now-1 ילקוט יוסף/.test((await who(s))[0]));
    await go(s, '314-now-2');
    ok('an address of its own', await s.$eval('#now-2', e => { const y = e.getBoundingClientRect().top; return e.classList.contains('on') && y > 40 && y < innerHeight - 100; }) && !await s.$('#notes[open]'));
    await go(s, 'diffs-now');
    const n = () => s.$$eval('.all .ruling', a => a.length), chip = k => s.click(`[data-who="${k}"]`);
    ok('the list', await n() === 40 && (await text(s, '.lead')).startsWith(all.length + ' '), await n());
    await chip('ci'); const ci = all.filter(r => r[2] === 'ci').length;
    ok('one book', await n() === ci && await s.$$eval('.all .ruling b', a => a.every(b => b.textContent.startsWith('חזון איש'))), ci);
    await chip(''); await s.fill('.filt input', 'פיצה');
    ok('by word', await n() === 1 && await s.$eval('.ruling .to', a => a.hash) === '#168-17');
    await s.context().grantPermissions(['clipboard-read', 'clipboard-write']); await s.click('.ruling .cp'); await s.waitForTimeout(100);
    const got = await s.evaluate(() => navigator.clipboard.readText());
    ok('copied with its source, and as our own words', /^פיצה\nילקוט יוסף, פסיקה ספרדית: /.test(got) && /סימן קס״ח סעיף י״ז\nבניסוח האתר/.test(got) && /https:\/\/www\.yalkut\.info\//.test(got), got);
    await go(s, 'diffs'); ok('the word is kept in the other list', await s.inputValue('.filt input') === 'פיצה');
    await go(s, 'find'); await s.fill('#fq', 'במבה'); await s.press('#fq', 'Enter');
    await s.waitForSelector('.hits[data-b=now] li a'); await s.click('.hits[data-b=now] li a'); await ready(s, '203-now-1');
    ok('found by search, and marked', await text(s, '#now-1 mark') === 'במבה', await s.evaluate(() => location.hash));
    const h = await open('home'), links = await h.$$eval('#modern .links a', a => a.map(e => e.hash));
    ok('four on the first page', links.length === 4 && new Set(links).size === 4 && links.every(x => /^#\d+-now-\d$/.test(x)), links);
    await h.click('#modern .links a'); ok('and they open', await until(h, () => document.querySelector('.ruling.on')));
  },
  async 'a bad connection'() {
    const p = await open('10'); p.quiet = true;
    await p.route('**/data/sa/1.json', r => r.abort()); await p.evaluate(() => { location.hash = '11'; });
    ok('told, with a way to try again', await until(p, () => /סימן י״א לא נטען/.test(document.querySelector('#msg').textContent) && document.querySelector('#msg button')));
    await p.unroute('**/data/sa/1.json'); await p.click('#msg button'); await ready(p, '11');
    ok('works the second time', /י״א/.test(await text(p, 'h1')) && await text(p, '#msg') === '');
    let free; const held = new Promise(r => { free = r; });
    await p.route('**/data/sa/9.json', async r => { await held; await r.continue(); });
    await p.evaluate(() => { location.hash = '95'; }); await p.waitForTimeout(350); await p.evaluate(() => { location.hash = '12'; }); await ready(p, '12'); free(); await p.waitForTimeout(400);
    ok('a late answer is not shown over the new page', /י״ב/.test(await text(p, 'h1')) && await text(p, '#msg') === '');
    await p.route('**/data/kh/1.json', r => r.abort()); await p.click('[data-more="1"]'); await p.click('[data-b=kh]');
    ok('a commentary too', await until(p, () => /כף החיים לא נטען/.test(document.querySelector('.nb').textContent)));
    await p.unroute('**/data/kh/1.json'); await p.click('.nb .btn');
    ok('and again', await until(p, () => document.querySelectorAll('.nb .note').length));
    const q = await browser.newPage(); await q.route('**/fonts/*', r => r.abort()); await q.goto(U + '#31');
    ok('opens without fonts', await q.waitForFunction(() => document.body.dataset.ready === '31', null, {timeout: 9000}).then(() => true, () => false));
  },
  async 'going back and strange addresses'() {
    const p = await open('home'); await go(p, '31'); await go(p, '31-2'); await p.goBack(); await ready(p, '31');
    ok('back', /ל״א/.test(await text(p, 'h1')));
    for (const h of ['700', '0', 'xyz', '31-99', '31-1-zz-4', 'bic-999', '31-1-mb-9999']) { await p.evaluate(h => { location.hash = h; }, h); ok('#' + h, await until(p, h => document.body.dataset.ready === h, h) && await p.$$eval('#view h1', a => a.length) === 1); }
  },
};
(async () => {
  browser = await chromium.launch();
  await Promise.all(Object.entries(T).filter(([k]) => k.includes(only)).map(async ([k, f]) => {
    const t = Date.now();
    await f().catch(e => ok(k, false, 'stopped: ' + e.message.split('\n').slice(0, 3).join(' ')));
    say.push(`     (${k}: ${((Date.now() - t) / 1000).toFixed(1)}s)`);
  }));
  console.log(say.filter(l => !process.env.SHORT || !l.startsWith('ok')).join('\n'));
  console.log({checks: say.filter(l => /^(ok|FAIL)/.test(l)).length, bad});
  await browser.close();
  process.exitCode = bad ? 1 : 0;
})();
