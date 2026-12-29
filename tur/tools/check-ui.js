// What a reader does in the app, in a real browser, against a server on port 8123, or PORT.
// node check-ui.js [words of the test names]
const {chromium} = require('playwright');
const U = `http://localhost:${process.env.PORT || 8123}/`, only = process.argv.slice(2).join(' ');
let bad = 0, browser;
const say = [];
const ok = (name, pass, more = '') => { if (!pass) bad++; say.push(`${pass ? 'ok  ' : 'FAIL'} ${name} ${more}`); };

// What the page may be given on claude.ai, played by the test: answers, a voice, a private store.
const CLAUDE = o => {
  const log = window.calls = {ask: [], said: [], stop: 0, wrote: []}, wait = ms => new Promise(r => setTimeout(r, ms));
  const docs = {}, subs = [];
  Object.entries(o.docs || {}).forEach(([k, v]) => { docs[k] = v; });
  const shot = () => ({docs: Object.entries(docs).map(([id, v]) => ({id, exists: true, data: () => Object.freeze({...v}), metadata: {hasPendingWrites: false}})), metadata: {fromCache: false}});
  window.remote = (id, v) => { if (v) docs[id] = v; else delete docs[id]; subs.forEach(f => f(shot())); };
  // the store as it is, a change this page has not been told of, and a picture of the store that comes late
  window.far = id => docs[id]; window.behind = (id, v) => { docs[id] = v; }; window.picture = shot; window.late = s => subs.forEach(f => f(s));
  const write = async (path, id, v) => { await wait(10); if (window.fail) throw Object.assign(Error('x'), {code: window.fail}); docs[id] = v; log.wrote.push([path, id, v]); };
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
      doc: id => ({set: v => write(path, id, v), update: async v => { if (!docs[id]) throw Object.assign(Error('x'), {code: 'invalid_argument'}); await write(path, id, {...docs[id], ...v}); }, delete: async () => { await write(path, id); delete docs[id]; }}),
      onSnapshot: f => { subs.push(f); setTimeout(() => f(shot()), o.slow || 40); return () => {}; },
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
// Letters of notes that a line break has parted from their word.
const apart = p => p.$$eval('.m', all => all.filter(m => {
  const w = document.createTreeWalker(m.closest('p'), NodeFilter.SHOW_TEXT);
  let t; while ((t = w.nextNode()) && (!(m.compareDocumentPosition(t) & 4) || t.parentElement.closest('.m')));
  if (!t || /^\s/.test(t.data)) return false;
  const r = document.createRange(); r.setStart(t, 0); r.setEnd(t, 1);
  return Math.abs(r.getBoundingClientRect().bottom - m.getBoundingClientRect().bottom) > 26;
}).map(m => m.closest('.seif').dataset.s + ' ' + m.textContent));
const ls = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), k);

const T = {
  async 'every screen opens and fits'() {
    const V = ['home', 'diffs', 'diffs-now', 'diffs-who', 'diffs-map', 'diffs-quiz', 'find', 'bic', 'bic-3-7', 'guide', 'about', '1', '31-tur', '31-daf', '31-2-mb-7', '31-by-4', '314-now-2', '695', '551', '697-daf'];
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
  async 'the explanation'() {
    const p = await open('263');
    const li = await p.$$eval('.rules li', a => a.map(e => [e.dataset.say, e.textContent, [...e.querySelectorAll('a')].map(x => x.hash).join(' ')]));
    ok('a rule on several seifim links to each', li.some(([, t, h]) => t.endsWith(' סעיף ו׳ סעיף ז׳') && h === '#263-6 #263-7'), li.length);
    const all = (await Promise.all([0, 1, 2, 3, 4, 5, 6].map(k => p.evaluate(k => fetch(`data/biur/${k}.json`).then(r => r.json()), k)))).flat();
    ok('no number of a seif inside the words', all.length === 697 && !all.some(b => /\(\d/.test([b.t, ...(b.r || []).map(r => r[0])].join(' '))), all.length);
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
    ok('the panel is there and has not taken the focus', await p.evaluate(() => document.querySelector('#notes').open && !document.activeElement.closest('#notes')));
    const top = () => p.$eval('#notes', e => Math.round(e.getBoundingClientRect().top));
    ok('beside the text from the top', await top() === 57, await top());
    await p.evaluate(() => document.querySelector('#s-7').scrollIntoView());
    ok('follows the seif', await until(p, () => /סעיף [ז-ח]׳/.test(document.querySelector('#notes-h').textContent)), await text(p, '#notes-h'));
    ok('stays in view', await top() === 57, await top());
    for (const [h, s, i] of [['158-3-mb-10', 'ג׳', 10], ['90-6-mb-14', 'ו׳', 14]]) { const q = await open(h, {w: 1280, h: 860}); await q.waitForSelector('.nb .note'); await q.waitForTimeout(300); ok(`#${h} stays at its note`, await text(q, '#notes-h') === 'סעיף ' + s && await q.$eval('.note.on', e => +e.dataset.i) === i, await text(q, '#notes-h')); }
    const q = await open('128', {w: 1280, h: 860}), seen = []; for (let i = 0; i < 7; i++) { await q.click('[data-go="1"]'); await q.waitForTimeout(80); seen.push(await text(q, '#notes-h')); }
    ok('one seif at a time', seen.join().replace(/סעיף |׳/g, '') === 'ב,ג,ד,ה,ו,ז,ח', seen);
    await q.waitForTimeout(1000); await q.mouse.move(900, 400); await q.mouse.wheel(0, 1e6); ok('to the last one', await until(q, () => /סעיף מ״[א-ה]/.test(document.querySelector('#notes-h').textContent)), await text(q, '#notes-h'));
    await p.focus('.books [aria-selected=true]'); await p.keyboard.press('ArrowLeft');
    ok('arrow keys move between books', await until(p, () => document.activeElement.dataset.b === 'bh'));
    await p.setViewportSize({width: 700, height: 900});
    ok('narrowing the window closes it', await until(p, () => !document.querySelector('#notes').open));
  },
  async 'letters of the notes'() {
    await Promise.all([360, 390, 1280].map(async w => { const p = await open('36', {w}); for (const n of [36, 158, 318, 8]) { await go(p, n + '-1'); const a = await apart(p); ok(`siman ${n} at ${w}: letters stay with their words`, !a.length && (await p.$$('.m')).length > 10, a.slice(0, 5)); } }));
  },
  async 'a linked note stays when the page grows'() {
    // the question box is added below the text a moment after the page has opened
    await Promise.all([['36-3-mb-14', 'ג׳'], ['31-2-mb-7', 'ב׳'], ['8-17-mb-44', 'י״ז'], ['12-3-mb-13', 'ג׳'], ['158-13-mb-46', 'י״ג']].map(async ([h, s]) => {
      const p = await open(h, {w: 1280, h: 900, claude: true}); await p.waitForSelector('#ask form'); await until(p, () => document.querySelector('.note.on')); await p.waitForTimeout(200);
      await p.mouse.move(900, 400); await p.mouse.wheel(0, 3); await p.waitForTimeout(250);
      ok('#' + h, (await text(p, '#notes-h')).includes(s) && !!await p.$('.note.on'), await text(p, '#notes-h'));
    }));
  },
  async 'copy with the source'() {
    const p = await open('31', {permissions: ['clipboard-read', 'clipboard-write']}), clip = () => p.evaluate(() => navigator.clipboard.readText());
    await p.click('[data-copy="2"]'); await until(p, () => /הועתק/.test(document.querySelector('#msg').textContent));
    let t = await clip();
    ok('a seif', /^בחוה"מ/.test(t) && /\nהרמ״א: וי"א/.test(t) && !/[{}]/.test(t) && t.endsWith('שולחן ערוך אורח חיים, סימן ל״א סעיף ב׳'), JSON.stringify(t.slice(-60)));
    const hol = await p.evaluate(() => [...document.querySelectorAll('.hal')].find(e => e.querySelector('h3').textContent === 'תפילין בחול המועד').id);
    await p.evaluate(id => { document.getElementById(id).open = true; }, hol); await p.click(`#${hol} .cp`); await p.waitForTimeout(100); t = await clip();
    ok('a halacha, side by side', /^תפילין בחול המועד\n\nפוסקי ספרד\nשולחן ערוך: .+ \(סעיף ב׳\)[^]*\n\nפוסקי אשכנז\nהרמ״א: [^]*\n\nשולחן ערוך אורח חיים, סימן ל״א סעיף ב׳\nבניסוח האתר שולחן ומפה/.test(t), t);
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
    ok('told where the note is kept', /נשמרת רק בדפדפן הזה/.test(await text(p, '#memo-w')));
    await go(p, 'about'); ok('and on the page about the site', /נשמרים רק בדפדפן הזה/.test(await text(p, '#view')));
    await go(p, 'home');
    ok('on the first page', /למדתם סימן אחד מתוך 697/.test(await text(p, '#next')) && /לשאול את <הרב>/.test(await text(p, '#kept')));
    await go(p, '12'); await p.click('#open');
    ok('a tick in the picker', await p.$eval('#pick [aria-current]', a => !!a.querySelector('[aria-label=נלמד]')));
    await p.keyboard.press('Escape'); await p.click('#done'); await p.click('#star'); await p.fill('#memo-t', ''); await p.waitForTimeout(500);
    ok('nothing is left of it', Object.keys((await ls(p, 'shulchan-mine'))[12]).join() === 'wait', JSON.stringify(await ls(p, 'shulchan-mine')));
    if (!await p.isVisible('#memo-t')) await p.click('#pen');
    await p.focus('#memo-t'); await p.keyboard.type('שלום '); await p.waitForTimeout(600); await p.keyboard.type('עולם'); await p.keyboard.press('Enter'); await p.waitForTimeout(600); await p.keyboard.type('שוב');
    ok('a pause while writing takes nothing away', await p.inputValue('#memo-t') === 'שלום עולם\nשוב', JSON.stringify(await p.inputValue('#memo-t')));
    await p.fill('#memo-t', ''); await p.waitForTimeout(500);
    const q = await p.context().newPage(); await q.goto(U + '#6'); await ready(q, '6'); await go(p, '6');
    await q.click('#done'); ok('another tab follows', await until(p, () => document.querySelector('#done').getAttribute('aria-pressed') === 'true'));
    await go(p, '5'); await p.click('#star'); const both = await ls(p, 'shulchan-mine');
    ok('and nothing is lost between them', both[5].star === 1 && !!both[6].done, JSON.stringify(both));
  },
  async 'lessons on the siman'() {
    for (const [n, k] of [[60, 5], [113, 4], [476, 1]]) {
      const p = await open(String(n)), t = await p.$$eval('.lessons li a', a => a.map(e => e.href));
      ok('lessons of ' + n, t.length === k && t.every(h => /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(h)));
      ok('and the whole series, ' + n, /list=PLAmY7g8o25q7/.test(await p.$eval('.lessons .acts a', a => a.href))); await p.context().close();
    }
    const p = await open('9'); ok('another teacher, no series', await p.$$eval('.lessons li', a => a.length) === 1 && !await p.$('.lessons .acts'));
  },
  async 'the guide'() {
    const p = await open('home', {keep: {who: 'b'}}), lift = () => p.$eval('.guide .cloth', d => d.open);
    await p.click('#next a[href="#guide"]'); await ready(p, 'guide');
    ok('from the first page', await text(p, 'h1') === 'מדריך לאתר');
    const was = await lift(); await p.click('#lift'); ok('the cloth lifts on the spot', was && !await lift());
    await p.click('.try summary'); ok('and the poskim open side against side', await p.$$eval('.try .bd', a => a.length) === 2 && /חול המועד/.test(await text(p, '.try h3')));
    await p.click('#mine'); await p.check('[name=who][value=s]'); await p.click('#set .btn.main');
    ok('the custom is chosen from it', await until(p, () => /ספרדים/.test(document.querySelector('#who').textContent) && document.querySelector('.guide .cloth')?.open === false));
    const to = await p.$$eval('.guide :is(.links,.acts) a[href^="#"]', a => [...new Set(a.map(e => e.getAttribute('href').slice(1)))]);
    for (const h of to) { const q = await open('guide'); await q.click(`.guide a[href="#${h}"]`); await until(q, () => !document.querySelector('.guide')); ok('leads somewhere: ' + h, !!await q.$('#view h1') && await text(q, '#msg') === ''); await q.context().close(); }
    await go(p, 'guide'); await p.click('.guide a[href^="#find-"]'); ok('an example searches at once', await until(p, () => document.querySelectorAll('.hits li').length > 3) && await p.inputValue('#fq') === 'מיקרוגל');
  },
  async 'learning pace'() {
    const day = n => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4 - n * 864e5).toISOString().slice(0, 10), M = {};
    for (let i = 0; i < 12; i++) M[i + 1] = {done: day(i % 8 === 7 ? 9 : i % 8)};
    const p = await open('about'); await p.evaluate(m => localStorage.setItem('shulchan-mine', JSON.stringify(m)), M); await p.reload(); await ready(p, 'about'); await go(p, 'home');
    const t = await text(p, '#next .soft');
    ok('days in a row and the end', /למדתם 12 סימנים מתוך 697\. 7 ימים ברצף\. בקצב הזה תסיימו ב[א-ת׳״ ]+ תש/.test(t), t);
    await p.evaluate(m => localStorage.setItem('shulchan-mine', JSON.stringify(m)), {1: {done: day(29)}, 2: {done: day(9)}, 3: {done: day(1)}}); await p.reload(); await ready(p, 'home');
    ok('a far end', /תסיימו ב[א-ת׳״ ]+ תת״[א-ח]/.test(await text(p, '#next .soft')), await text(p, '#next .soft'));
  },
  async 'private store'() {
    const p = await open('12', {claude: {docs: {s5: {done: '2026-01-01', star: 1}, s12: {note: 'מהטלפון'}}}});
    ok('what another device saved', await until(p, () => /"5":\{"done":"2026-01-01"/.test(localStorage.getItem('shulchan-mine'))));
    ok('told that it is kept in the private store', await until(p, () => /באחסון הפרטי שלכם/.test(document.querySelector('#memo-w').textContent)));
    await p.click('#done');
    ok('written to my own place', await until(p, () => calls.wrote.length) && await p.evaluate(() => { const [path, id, v] = calls.wrote[0]; return path === 'data/users/u1' && id === 's12' && v.done && v.note === 'מהטלפון' && !('wait' in v); }), JSON.stringify(await p.evaluate(() => calls.wrote)));
    ok('confirmed', await until(p, () => !/wait/.test(localStorage.getItem('shulchan-mine'))));
    await p.evaluate(() => remote('s5', null));
    ok('removed elsewhere', await until(p, () => !JSON.parse(localStorage.getItem('shulchan-mine'))[5]));
    await go(p, 'home'); await p.evaluate(() => remote('s20', {star: 1}));
    ok('the first page follows', await until(p, () => /כ׳/.test(document.querySelector('#kept').textContent)));
    const d = await open('12', {claude: {docs: {s12: {note: 'מהמחשב', done: '2026-01-01'}}, slow: 700}});
    await d.click('#star');
    ok('a note from another device appears', await until(d, () => document.querySelector('#memo-t').value === 'מהמחשב' && document.querySelector('#done').getAttribute('aria-pressed') === 'true' && document.querySelector('#pen').classList.contains('has')));
    ok('a mark made before it came is joined to it', await until(d, () => calls.wrote.length) && await d.evaluate(() => { const x = far('s12'); return x.done === '2026-01-01' && x.star === 1 && x.note === 'מהמחשב'; }), JSON.stringify(await d.evaluate(() => calls.wrote)));
    await d.click('#pen'); await d.click('h1'); await d.waitForTimeout(100);
    ok('opening and closing the note changes nothing', await d.evaluate(() => calls.wrote.length) === 1 && (await ls(d, 'shulchan-mine'))[12].note === 'מהמחשב');
    const g = await open('about'); await g.evaluate(() => localStorage.setItem('shulchan-mine', '{"5":{"star":1},"7":{"star":1,"wait":["star"]}}')); await g.addInitScript(CLAUDE, {docs: {s9: {star: 1}}}); await g.reload();
    ok('removed on another device while this one was closed', await until(g, () => { const m = JSON.parse(localStorage.getItem('shulchan-mine')); return !m[5] && m[7] && m[9]; }), JSON.stringify(await ls(g, 'shulchan-mine')));
    const q = await open('12', {claude: true}); await q.evaluate(() => { window.fail = 'quota_exceeded'; }); await q.click('#star');
    ok('a full store is told', await until(q, () => /מלא/.test(document.querySelector('#msg').textContent)) && (await ls(q, 'shulchan-mine'))[12].star === 1);
    const r = await open('12', {claude: {docs: {s12: {note: 'ישן'}}}}); await until(r, () => document.querySelector('#memo-t').value === 'ישן');
    await r.evaluate(() => { window.old = picture(); behind('s12', {note: 'חדש'}); }); await r.click('#star');
    ok('a note written elsewhere a moment before is not overwritten', await until(r, () => far('s12').star === 1 && far('s12').note === 'חדש'), JSON.stringify(await r.evaluate(() => far('s12'))));
    await until(r, () => !/wait/.test(localStorage.getItem('shulchan-mine'))); await r.evaluate(() => late(old));
    ok('an older picture of the store does not undo a mark', await r.getAttribute('#star', 'aria-pressed') === 'true' && (await ls(r, 'shulchan-mine'))[12].star === 1);
    await r.evaluate(() => { window.fail = 'unavailable'; }); await r.click('#done'); await r.waitForTimeout(300); await r.evaluate(() => { window.fail = ''; });
    ok('a write that failed is tried again', await until(r, () => !!far('s12').done && !/wait/.test(localStorage.getItem('shulchan-mine'))), JSON.stringify(await r.evaluate(() => far('s12'))));
  },
  async 'a store that may not be written'() {
    const p = await open('12', {claude: true});
    await until(p, () => /באחסון הפרטי/.test(document.querySelector('#memo-w').textContent));
    await p.evaluate(() => { window.fail = 'invalid_argument'; }); await p.click('#star');
    ok('kept here, and says so', await until(p, () => /רק בדפדפן הזה/.test(document.querySelector('#memo-w').textContent)) && (await ls(p, 'shulchan-mine'))[12].star === 1);
    await p.evaluate(() => { calls.wrote.length = 0; window.fail = ''; }); await p.click('#done'); await p.waitForTimeout(400);
    ok('and the store is left alone', !(await p.evaluate(() => calls.wrote.length)) && await p.getAttribute('#done', 'aria-pressed') === 'true');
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
    ok('refused: a line says so', await until(p, () => /בלי רשות/.test(document.querySelector('#ask').textContent)) && !await p.$('#ask form'));
    await p.evaluate(() => { location.hash = '#32'; }); await ready(p, '32'); await p.waitForTimeout(300);
    ok('and the next siman does not offer it', !await p.$('#ask form'));
    const long = await open('36', {claude: true}); await long.waitForSelector('#ask form'); await long.fill('#q', 'מה צורת האות אלף?'); await long.click('#ask form .btn'); await until(long, () => calls.ask.length);
    const [mb, kh] = (await long.evaluate(() => calls.ask[0])).split('כף החיים (פוסק ספרדי):');
    ok('long notes are shortened, not left out', kh.split('סעיף').length > 5 && kh.length > 9000 && mb.length > 9000 && /משנת סופרים: /.test(mb), [mb.length, kh.length]);
    await go(long, '1'); await long.waitForSelector('#ask form'); await long.click('.ideas .btn'); await until(long, () => calls.ask.length === 2);
    ok('and are named by the letters printed on them', /אות יח: בעת/.test(await long.evaluate(() => calls.ask[1])));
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
    await go(p, '451'); await p.waitForSelector('#hear:not([hidden])'); await p.evaluate(() => [...document.querySelectorAll('.hal')].find(e => e.querySelector('h3').textContent === 'הכשרת מיקרוגל לפסח').querySelector('summary').click()); const before = await p.evaluate(() => calls.said.length); await p.click('#hear');
    ok('of many answers, only the open ones', await until(p, n => calls.said.length > n, before) && await p.evaluate(() => { const t = calls.said.at(-1)[0].map(l => l.text); return t.includes('הכשרת מיקרוגל לפסח') && !t.includes('הכשרת תנור אפייה לפסח'); }));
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
    const q = await open('31', {keep: {who: 'a', book: 'mb'}}); await q.click('#who'); await q.check('[name=who][value=s]'); await q.click('#set .btn.main'); await until(q, () => [...document.querySelectorAll('.cloth')].every(d => !d.open)); await q.click('[data-more="1"]');
    ok('the custom brings its commentary', await until(q, () => /^כף החיים/.test(document.querySelector('.books [aria-selected=true]')?.textContent)), await text(q, '.books [aria-selected=true]'));
    await go(p, 'home'); ok('the first page does not ask again', !await p.isVisible('.who'));
    const h = await open('home'); await h.click('[data-who=a]');
    ok('the question on the first page', /אשכנזים/.test(await text(h, '#who')));
  },
  async 'search'() {
    const p = await open('find');
    const P = await p.evaluate(async () => Object.fromEntries((await Promise.all([0, 1, 2, 3, 4, 5, 6].map(k => fetch(`data/biur/${k}.json`).then(r => r.json())))).flat().flatMap(b => (b.q || []).map((r, i) => [r[1], `#${b.n}-now-${i + 1}`])))), now = title => P[title];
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
    const count = async q => { await p.fill('#fq', q); await p.keyboard.press('Enter'); await until(p, q => sessionStorage.getItem('shulchan-q') === q && document.querySelector('.count,.res > p:only-child') && !/מחפש/.test(document.querySelector('.res').textContent), q); await p.waitForTimeout(150); return (await p.$('.count')) ? text(p, '.count') : ''; };
    for (const L of [['בישול', 'בשול'], ['כיסוי', 'כסוי'], ['שיעור', 'שעור'], ['דיבור', 'דבור']]) for (const q of L) { await count(q); await p.click('.chips [data-b=kh]'); ok(`${q} finds ${L}`, await until(p, L => { const m = [...document.querySelectorAll('.hits mark')].map(e => e.textContent); return L.every(w => m.some(x => x.endsWith(w))) || (document.querySelector('.hits .btn')?.click(), false); }, L)); }
    ok('a word that is everywhere is named', /^תוצאה אחת\. ״שבת״: נמצא כמעט בכל סימן/.test(await count('פיצה שבת')), await count('פיצה שבת'));
    const at = async (q, h) => { await count(q); return until(p, h => [...document.querySelectorAll('.hits[data-b=now] a')].some(a => a.hash === h), h); };
    ok('one for many', await at('תרופה ביום טוב', now('תרופות ביום טוב'))); ok('many for one', await at('מעוברות ביום כיפור', now('מעוברת ביום הכיפורים')));
    ok('the words of today', await at('יולדת כיפור', now('יולדת ביום הכיפורים')) && await at('פלאפון בבית הכנסת', now('טלפון בבית הכנסת')) && await at('אישה לולב', now('נשים וברכה על הלולב')));
    ok('and an answer that has another form of the word', await at('גוי מדליק אור', now('גוי שהדליק אור')) && await at('זבל', now('פח אשפה ליד מי שמברך')) && await at('צעצוע', now('לגו, בובות וצעצועים בשבת')));
    const part = await count('קידוש על פיצה'); ok('when no place has all the words, the nearest', /בלי ״קידוש״/.test(part) && await until(p, () => /פיצה/.test(document.querySelector('.hits mark')?.textContent)), part);
    await count('קמיצה'); await p.click('.chips [data-b=sa]');
    ok('small glosses are searched', await until(p, () => [...document.querySelectorAll('.hits a')].some(a => a.hash === '#179-6')));
    await count('חטוטרת'); await p.click('.chips [data-b=mb]'); await p.waitForSelector('.hits[data-b=mb] li a');
    const essay = await p.$$eval('.hits a', a => a.filter(e => /משנת סופרים/.test(e.textContent)).map(e => e.hash)); ok('and the essay on the letters', essay.length > 0, essay);
    if (essay.length) { await p.click(`.hits a[href="${essay[0]}"]`); await ready(p, essay[0].slice(1)); ok('which opens at the place', await until(p, () => document.querySelector('.nb .on mark'))); await p.keyboard.press('Escape'); await go(p, 'find'); }
    await p.fill('#fq', 'תפילין'); await go(p, 'diffs'); await p.waitForTimeout(600); await p.selectOption('.filt select', {index: 1}); ok('leaving while typing marks nothing elsewhere', !await p.$('#view mark')); await go(p, 'find');
    await count('הבדלה'); await p.click('.chips [data-b=kh]'); await until(p, () => document.querySelectorAll('.hits li').length === 20);
    p.quiet = true; await p.route('**/data/kh/*', r => r.abort()); await p.click('.hits .btn'); await p.waitForSelector('.err .btn'); await p.unroute('**/data/kh/*'); await p.click('.err .btn');
    ok('a list that was cut goes on', await until(p, () => document.querySelectorAll('.hits li').length === 40 && !document.querySelector('.err'))); p.quiet = false;
    const s = await open('find', {keep: {who: 's'}}); await s.fill('#fq', 'תענית חלום'); await s.keyboard.press('Enter'); await s.click('.chips [data-b=rm]'); await s.waitForSelector('.hits[data-b=rm] li a'); await s.click('.hits a'); await s.waitForSelector('.seif.on');
    ok('Sephardim see what they found in the Rema', await s.$eval('.seif.on mark', e => e.getClientRects().length > 0), await s.evaluate(() => location.hash));
    for (const [q, re] of [['ל״א', /סימן|תפילין בשבת/], ['זזזזז', /לא נמצא/]]) { await p.fill('#fq', q); await p.keyboard.press('Enter'); ok('for ' + q, await until(p, r => new RegExp(r).test(document.querySelector('.res').textContent), re.source)); }
    p.quiet = true; await p.route('**/data/find/*', r => r.abort()); await p.reload(); await p.waitForSelector('#fq'); await p.fill('#fq', 'סוכה'); await p.keyboard.press('Enter');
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
    await p.selectOption('.filt select', ''); await p.fill('.filt input', 'ט"ו'); const straight = await n(); await p.fill('.filt input', 'ט״ו'); ok('any quote mark', straight > 0 && straight === await n(), straight);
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
    const t = await open('31-daf', {w: 1060, h: 900, keep: {vol: 'tur'}}), links = () => t.$$eval('.desk .seg a, .desk .nav a', a => a.map(e => e.hash).join(' '));
    ok('ways and neighbours', await links() === '#31-sa #31-tur #31-daf #30 #41', await links());
    await t.mouse.move(500, 500); await t.mouse.wheel(0, 1e6);
    ok('follow the reader to the end', await until(t, () => /^#(39|40)-daf$/.test(location.hash) && document.querySelector('.desk .seg a').hash === location.hash.replace('daf', 'sa') && /סימן (ל״ט|מ׳)/.test(document.querySelector('.desk h1').textContent)) && / #30 #41$/.test(await links()), await links());
    await t.click('#who'); await t.check('[name=rashi]'); await t.click('#set .btn.main');
    ok('Rashi letters from the settings', await until(t, () => document.querySelector('#rashi').getAttribute('aria-pressed') === 'true' && [...document.querySelectorAll('.ln[data-w]')].every(e => !e.dataset.w || Math.abs(e.offsetWidth - e.dataset.w) <= 2)));
    const m = await open('113-daf', {w: 360, h: 700, keep: {vol: 'tur'}}), f = () => m.$eval('.wrap', e => 16 * e.offsetHeight / e.dataset.h), b = await f();
    await m.click('#plus'); await m.click('#plus');
    ok('large enough on a phone', await f() > 11 && await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${b.toFixed(1)} -> ${(await f()).toFixed(1)}px`);
  },
  async 'rulings of our own time'() {
    const p = await open('1', {keep: {who: 'a'}}), kol = await p.evaluate(async () => (await Promise.all([0, 1, 2, 3, 4, 5, 6].map(async k => (await fetch(`data/biur/${k}.json`)).json()))).flat().map(b => ({q: [], ...b})));
    const all = await p.evaluate(async () => (await fetch('data/now.json')).json()), Q = n => kol[n - 1].q, find = (n, t) => Q(n).findIndex(h => h[1] === t) + 1;
    const SIDE = {sa: 's', bi: 's', kh: 's', yy: 's', rm: 'a', mb: 'a', bh: 'a', ah: 'a', ci: 'a', im: 'a'}, NAMES = {sa: 'שולחן ערוך', bi: 'בן איש חי', kh: 'כף החיים', yy: 'ילקוט יוסף', rm: 'הרמ״א', mb: 'משנה ברורה', bh: 'ביאור הלכה', ah: 'ערוך השולחן', ci: 'חזון איש', im: 'אגרות משה'};
    // what the cards of a siman show -> [title, [[side, the poskim in it, what is said of the difference], ...]]
    const cards = q => q.$$eval('.hal', a => a.map(e => [e.querySelector('h3').textContent, [...e.querySelectorAll('.bd')].map(b => [b.dataset.side, [...b.querySelectorAll('dt')].map(d => d.textContent).join(), b.querySelector('.vs')?.textContent || ''])]));
    const want = (n, first) => Q(n).map(([, t, rows, ds, da]) => [t, (first === 'a' ? 'as' : 'sa').split('').map(x => [x, [...new Set(rows.filter(r => SIDE[r[0]] === x).map(r => NAMES[r[0]]))].join(), ({s: ds, a: da}[x] || '').replace(/^=$/, 'אין ביניהם הבדל.').replace(/^(?!$|אין ביניהם הבדל\.$)/, 'ההבדל ביניהם: ')]).filter(b => b[1])]);
    ok('every posek with his side, the reader\'s side first, and the difference among them', JSON.stringify(await cards(p)) === JSON.stringify(want(1, 'a')), JSON.stringify((await cards(p))[0]));
    ok('the halachot of a siman stand by seif', kol.every(b => b.q.every((h, i) => !i || h[0] >= b.q[i - 1][0])));
    ok('all the poskim on a siman that was read', new Set(Q(1).flatMap(h => h[2].map(r => r[0]))).size >= 6, [...new Set(Q(1).flatMap(h => h[2].map(r => r[0])))]);
    ok('the first open, the others titles', await p.$$eval('.hal', a => a.every((e, i) => e.open === !i)) && await p.$$eval('.hal>summary', a => a.every(e => e.offsetHeight >= 44)));
    await p.click('#all'); ok('all of them at once', await p.$$eval('.hal', a => a.every(e => e.open)) && await text(p, '#all') === 'לסגור את ההלכות');
    ok('each row says where it is written', await p.$$eval('.bd dd', a => a.every(d => { const x = d.querySelector('.from'); return x && x.textContent.length > 4 && /^(#\d+(-\d+)?(-[a-z]+-\d+)?|#bic-\d+-\d+|https:\/\/.+)$/.test(x.getAttribute('href')); })));
    // the note opens beside the ruling, and the reader stays where he is
    const y = () => p.evaluate(() => scrollY), src = b => p.$eval(`.from[href*="${b}"]`, a => { a.scrollIntoView({block: 'center'}); return a.hash.match(/\d+$/)[0]; });
    const no = await src('-kh-'), before = await y(); await p.click('.from[href*="-kh-"]');
    ok('a note of Kaf HaChaim opens from its row', await until(p, no => document.querySelector('#notes[open] .note.on')?.dataset.i === no && document.querySelector('#notes [aria-selected=true]').dataset.b === 'kh', no) && await p.evaluate(() => location.hash) === '#1');
    await p.click('#notes .x2'); ok('and closing it leaves the reader in place', Math.abs(await y() - before) < 3, [before, await y()]);
    const let_ = await src('#bic-'); await p.click('.from[href*="#bic-"]');
    ok('and so a letter of Ben Ish Chai', await until(p, i => /בן איש חי/.test(document.querySelector('#notes-h').textContent) && document.querySelector('#notes .note.on')?.dataset.i.endsWith('-' + i), let_) && await p.evaluate(() => location.hash) === '#1');
    await p.click('#notes .x2'); await p.click('#all'); ok('and closed again', await p.$$eval('.hal', a => a.every(e => !e.open)));
    const w2 = await open('2', {w: 1280, h: 900}); await w2.click('#all');
    ok('side by side on a wide screen', await w2.$$eval('.bds', a => a.filter(e => e.children.length === 2).every(e => { const [x, y] = [...e.children].map(c => c.getBoundingClientRect()); return Math.abs(x.top - y.top) < 2 && x.left > y.right; })) && await w2.$$eval('.bds', a => a.some(e => e.children.length === 2)));

    const outside = await p.evaluate(async () => (await Promise.all([0, 1, 2, 3, 4, 5, 6].map(async k => (await fetch(`data/biur/${k}.json`)).text()))).join().match(/https?:\/\/[^/"]+/g));
    ok('outside only known sites', outside.every(h => /^https:\/\/(ph\.yhb\.org\.il|(www\.)?etzion\.org\.il|he\.wikipedia\.org|hebrewbooks\.org|www\.yalkut\.info|www\.hidabroot\.org|www\.kikar\.co\.il)$/.test(h)), [...new Set(outside)]);
    await go(p, '314');
    const out = q => q.$$eval('.out:not(.at) a', a => a.map(e => decodeURI(e.href)));
    ok('one page of Yalkut Yosef on the siman', await text(p, '.out:not(.at)') === 'ילקוט יוסף: איסור בנין וסתירה בשבת' && (await out(p)).join() === 'https://www.yalkut.info/2014/04/09/סימן-שיד-איסור-בנין-וסתירה-בשבת/', await out(p));
    await go(p, '313'); ok('or to its subject', await text(p, '.out:not(.at)') === 'הלכות שבת באתר ילקוט יוסף' && (await out(p)).join() === 'https://www.yalkut.info/category/הלכות-שבת/', await out(p));
    await go(p, '158'); ok('a few pages are open to see', await p.$eval('.out:not(.at)', e => e.open) && /סימן קנ״ח באתר ילקוט יוסף: 2 דפים/.test(await text(p, '.out:not(.at) summary')) && (await out(p)).length === 2);
    await go(p, '318'); const shut = !await p.$eval('.out:not(.at)', e => e.open); await p.click('.out:not(.at) summary');
    ok('many are folded until asked for', shut && await p.$eval('.out:not(.at) li a', e => e.offsetHeight >= 44) && (await out(p)).length > 9 && new Set(await out(p)).size === (await out(p)).length, (await out(p)).length);
    const places = q => q.$$eval('.at li,.at p', a => a.map(e => e.textContent)), sides = q => q.$$eval('.biur .out', a => a.map(e => e.matches('.at') ? 'ci' : 'yy').join()), none = async n => { await go(p, String(n)); return p.$$eval('.none', a => a.map(e => e.textContent)); };
    await go(p, '253'); const at = await places(p);
    ok('where the Chazon Ish deals with the siman, the reader\'s side first', at.length === 3 && at.every(t => /^סימן ל״[וזח]: [א-ת]/.test(t)) && await sides(p) === 'ci,yy' && await text(p, '.at summary') === 'סימן רנ״ג בספר חזון איש: 3 מקומות' && await p.$eval('.at a', a => a.href === 'https://hebrewbooks.org/14336' && a.offsetHeight >= 44), at);
    ok('and what was not found is said', (await none(380)).at(-1) === 'באתר ילקוט יוסף לא מצאנו דף על הסימן הזה.' && !await p.$('.out:not(.at)'), await none(380));
    ok('one place is one line', (await places(p)).join() === 'חזון איש, סימן פ״א: ביטול רשות של מי ששכח לערב' && !await p.$('.at summary'));
    ok('of both books', /באתר ילקוט יוסף, וגם לא במפתח של ספר חזון איש/.test((await none(416)).at(-1)) && !await p.$('.out'));
    ok('an answer from another page is said to be so', (await none(404)).some(t => /^לסימן הזה אין דף משלו באתר ילקוט יוסף. מה שמובא כאן בשמו בא מדף אחר/.test(t)) && !await p.$('.out:not(.at)'));
    ok('and so for the other book', (await none(90)).some(t => /^הסימן הזה אינו במפתח של ספר חזון איש. מה שמובא כאן בשמו בא מן המקור/.test(t)) && !await p.$('.at'));
    // who of the seven has nothing on a siman yet is said there, and only of him
    const SEVEN = ['bi', 'kh', 'yy', 'mb', 'ah', 'ci', 'im'];
    for (const n of [1, 6, 314, 416]) {
      const have = new Set(Q(n).flatMap(h => h[2].map(r => r[0]))), lack = SEVEN.filter(k => !have.has(k) && !(k === 'mb' && have.has('bh'))).map(k => NAMES[k]).join(', '), said = (await none(n)).filter(t => t.startsWith('בסימן הזה עוד לא הבאנו פסק של ')).join();
      ok(`siman ${n}: who is not here yet`, said === (lack && `בסימן הזה עוד לא הבאנו פסק של ${lack}.`), [said, lack]);
    }
    const fine = async n => { await go(p, n); return /מידע כללי ולא ייעוץ רפואי/.test(await text(p, '.biur .fine')); };
    ok('answers on health are said not to be medical advice, and only they', await fine('554') && await fine('442') && !await fine('423'));
    ok('every siman has its line', kol.length === 697 && kol.every(b => (b.c || []).every(([s, t]) => s >= 1 && s <= 156 && t.length > 5)) && kol.filter(b => b.c).length > 190, kol.filter(b => b.c).length);

    const s = await open('1', {keep: {who: 's'}}); ok('Sephardim: the other way round', JSON.stringify(await cards(s)) === JSON.stringify(want(1, 's')));
    await go(s, '253'); ok('in the places too', await sides(s) === 'yy,ci', await sides(s));
    await go(s, '1-now-3');
    ok('an address of its own', await s.$eval('#now-3', e => { const y = e.getBoundingClientRect().top; return e.open && e.classList.contains('on') && y > 40 && y < innerHeight - 100; }) && !await s.$('#notes[open]'));
    const w = await open('1-now-3', {w: 1280, h: 860}); await w.waitForSelector('.nb .note');
    ok('and no note of the commentary is marked by it', !await w.$('.note.on') && !!await w.$('#now-3.on'));

    await go(s, 'diffs-now');
    const n = () => s.$$eval('.all .hal', a => a.length), chip = k => s.click(`[data-who="${k}"]`), small = () => s.$$eval('.all .hal small', a => a.map(e => e.textContent));
    ok('the list', await n() === 40 && (await text(s, '.lead')).startsWith(all.length + ' '), await n());
    ok('as many as in all the simanim', all.length === kol.reduce((c, b) => c + b.q.length, 0), all.length);
    ok('a button for every posek who has a ruling', (await s.$$eval('[data-who]', a => a.map(e => e.dataset.who))).join() === ['', ...['bi', 'kh', 'yy', 'mb', 'bh', 'ah', 'ci', 'im'].filter(k => all.some(r => r[3].split(' ').includes(k)))].join());
    await chip('ci'); const ci = all.filter(r => r[3].split(' ').includes('ci')).length;
    ok('one posek', await n() === Math.min(ci, 40) && (await small()).every(t => t.includes('חזון איש')) && (await text(s, '[data-who=ci] span')) === String(ci), ci);
    await chip(''); await s.selectOption('#apart', 's'); const ds = all.filter(r => r[4]?.includes('s')).length;
    ok('only where the Sephardi poskim differ', ds > 0 && await n() === Math.min(ds, 40), [ds, await n()]);
    await s.click('.all .hal summary'); await s.waitForSelector('.all .bd[data-side=s] .vs span'); ok('and the difference is there', (await s.$eval('.all .bd[data-side=s] .vs', e => e.textContent)).length > 25);
    await s.selectOption('#apart', ''); await s.fill('.filt input', 'פיצה');
    ok('by word', await n() === 1 && /^סימן קס״ח, סעיף י״ז/.test((await small())[0]), await small());
    await s.click('.all .hal summary'); await s.waitForSelector('.all .bds');
    await s.context().grantPermissions(['clipboard-read', 'clipboard-write']); await s.click('.hal .cp'); await s.waitForTimeout(100);
    const got = await s.evaluate(() => navigator.clipboard.readText());
    ok('copied with its source, and as our own words', /^פיצה\n\nפוסקי ספרד\n/.test(got) && /\nילקוט יוסף: /.test(got) && /סימן קס״ח סעיף י״ז\nבניסוח האתר/.test(got) && /https:\/\/www\.yalkut\.info\//.test(got), got);
    ok('its place is a link', await s.$eval('.hal .to', a => a.hash) === '#168-17');
    await go(s, 'diffs'); ok('the word is kept in the other list', await s.inputValue('.filt input') === 'פיצה');
    const beside = () => s.$$eval('.all .diff h3', a => a.every(h => { const y = r => (r.top + r.bottom) / 2; return Math.abs(y(h.querySelector('.cp').getBoundingClientRect()) - y(h.querySelector('span').getClientRects()[0])) < 16; }));
    await s.fill('.filt input', ''); ok('and the copy button stays beside a long title', await s.$$eval('.all .diff', a => a.length) === 40 && await beside());

    await go(s, 'find'); await s.fill('#fq', 'במבה'); await s.press('#fq', 'Enter');
    await s.waitForSelector('.hits[data-b=now] li a'); await s.click('.hits[data-b=now] li a'); const bamba = Q(203).findIndex(h => JSON.stringify(h).includes('במבה')) + 1; await ready(s, `203-now-${bamba}`);
    ok('found by search, and marked', await text(s, `#now-${bamba} mark`) === 'במבה' && await s.$eval(`#now-${bamba}`, e => e.open !== false), await s.evaluate(() => location.hash));
    const micro = find(451, 'הכשרת מיקרוגל לפסח'), many = Q(451).length; await go(s, `451-now-${many}`);
    ok('the last of a siman too, opened', many > 9 && await s.$eval(`#now-${many}`, e => e.classList.contains('on') && e.open && e.querySelector('dd').offsetHeight > 0));
    await s.click(`#now-${micro} summary`); await s.click(`#now-${micro} .cp`); await s.waitForTimeout(100);
    ok('and copied like the rest', /^הכשרת מיקרוגל לפסח\n\nפוסקי ספרד\n[^]*ילקוט יוסף: /.test(await s.evaluate(() => navigator.clipboard.readText())));
    const few = kol.find(b => b.q.length > 1 && b.q.length < 4).n; await go(s, String(few)); ok('a few are open to see', !await s.$('.hal.fold,#all') && !!await s.$('#now-2 dd'), few);

    const h = await open('home'), links = await h.$$eval('#modern .links a', a => a.map(e => e.hash));
    ok('four on the first page', links.length === 4 && new Set(links).size === 4 && links.every(x => /^#\d+-now-\d+$/.test(x)), links);
    ok('of the poskim of our own time, under their own titles', (await h.$$eval('#modern .links a', a => a.map(e => [e.hash, e.querySelector('span').firstChild.textContent]))).every(([x, t]) => { const [, n, i] = x.match(/^#(\d+)-now-(\d+)$/), q = Q(+n)[i - 1]; return q[1] === t && q[2].some(r => /yy|ci|im/.test(r[0])); }));
    await h.click('#modern .links a'); ok('and they open', await until(h, () => document.querySelector('.hal.on')));

    await go(h, 'diffs-who');
    ok('who the poskim are', (await h.$$eval('.links b', a => a.map(e => e.textContent))).join() === Object.values(NAMES).filter(x => x !== 'ביאור הלכה').join(), await h.$$eval('.links b', a => a.map(e => e.textContent)));
    await h.click('.acts a[href="#diffs-now-a"]'); await ready(h, 'diffs-now-a'); const da = all.filter(r => r[4]?.includes('a')).length;
    ok('and from there to where they differ', await h.$$eval('.all .hal', a => a.length) === Math.min(da, 40) && await h.$eval('#apart', e => e.value) === 'a', da);
  },
  async 'a printed page that does not load'() {
    const p = await open('31-daf', {w: 1100}); p.quiet = true;
    await p.route('**/data/4.json', r => r.abort()); await p.evaluate(() => { location.hash = '41-daf'; });
    ok('told', await until(p, () => /סימן מ״א לא נטען/.test(document.querySelector('#msg').textContent)));
    await p.click('#rashi'); await p.waitForTimeout(700);
    ok('the page that stayed is justified in Rashi letters', await p.evaluate(() => document.body.classList.contains('rashi') && [...document.querySelectorAll('.ln[data-w]')].every(e => !e.dataset.w || Math.abs(e.offsetWidth - e.dataset.w) <= 2)));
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
    const e = await browser.newPage(), asked = []; let come; const list = new Promise(r => { come = r; });
    e.on('request', r => asked.push(r.url().replace(U, ''))); await e.route('**/data/index.json', async r => { await list; await r.continue(); });
    await e.goto(U + '#31-2'); await e.waitForTimeout(700);
    ok('the siman is fetched while the list is still on its way', ['js/siman.js', 'data/sa/3.json', 'data/biur/0.json'].every(x => asked.includes(x)), asked.length);
    come(); ok('and opens, with the list fetched once', await e.waitForFunction(() => document.body.dataset.ready === '31-2').then(() => true, () => false) && asked.filter(x => x === 'data/index.json').length === 1);
    const q = await browser.newPage(); await q.route('**/fonts/*', r => r.abort()); await q.goto(U + '#31');
    ok('opens without fonts', await q.waitForFunction(() => document.body.dataset.ready === '31', null, {timeout: 9000}).then(() => true, () => false));
  },
  async 'the calendar'() {
    for (const [d, re] of [['2029-12-09', /^חנוכה/], ['2029-12-10', /עשרה בטבת/], ['2027-01-01', /ערב שבת/], ['2026-12-05', /^חנוכה/], ['2026-12-12', /^חנוכה/], ['2026-12-13', /עשרה בטבת/]]) {
      const c = await browser.newContext(), p = await c.newPage(); await p.clock.setFixedTime(new Date(d + 'T12:00:00')); await p.goto(U); await ready(p, 'home');
      const h = await p.$$eval('#view h2', a => a.map(e => e.textContent)); ok(d, h.some(x => re.test(x)), h);
    }
  },
  async 'keyboard on a phone screen'() {
    const p = await open('diffs-now', {h: 700});
    const under = [];
    for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); const r = await p.evaluate(() => { const b = document.activeElement.getBoundingClientRect(), t = document.querySelector('#tabs').getBoundingClientRect().top; return document.activeElement.closest('#tabs') || b.bottom <= t + 1 && b.top >= 0 ? 0 : Math.round(b.bottom - t); }); if (r) under.push(r); }
    ok('nothing with the focus is under the bar', !under.length, under);
    const q = await open('find', {h: 700}), cut = []; await q.fill('#fq', 'נר חנוכה'); await q.keyboard.press('Enter'); await q.waitForSelector('.hits li mark');
    for (let i = 0; i < 24; i++) { await q.keyboard.press('Tab'); const r = await q.evaluate(() => { const e = document.activeElement, b = e.getBoundingClientRect(); return e.closest('.chips') && (b.left < -1 || b.right > innerWidth + 1) ? e.textContent : 0; }); if (r) cut.push(r); }
    ok('a chip with the focus is whole', !cut.length, cut);
    const h = await open('home'); await h.focus('.now .btn'); await h.keyboard.press('Tab'); ok('the ring shows on the dark table', await h.evaluate(() => getComputedStyle(document.activeElement).outlineColor) === 'rgb(255, 198, 92)');
  },
  async 'going back and strange addresses'() {
    const p = await open('home'); await go(p, '31'); await go(p, '31-2'); await p.goBack(); await ready(p, '31');
    ok('back', /ל״א/.test(await text(p, 'h1')));
    for (const h of ['700', '0', 'xyz', '31-99', '31-1-zz-4', 'bic-999', '31-1-mb-9999']) { await p.evaluate(h => { location.hash = h; }, h); ok('#' + h, await until(p, h => document.body.dataset.ready === h, h) && await p.$$eval('#view h1', a => a.length) === 1); }
    for (const h of ['31-99', '314-now-99']) { await go(p, '318-15'); await go(p, h); ok(`#${h} opens at the top`, await p.evaluate(() => scrollY) === 0); }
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
