// The printed page, every siman of both volumes: rendered letters == source letters, nothing outside the frame, no overlaps.
// node check.js tur|sa [part parts [every]], against a server on port 8123, or PORT.
const {chromium} = require('playwright'), fs = require('fs'), D = __dirname + '/../data/';
const [vol = 'tur', part = 0, parts = 1, every = 1] = process.argv.slice(2);
(async () => {
  const ns = JSON.parse(fs.readFileSync(D + 'index.json')).map(x => x.n).filter(n => vol === 'sa' || n % 10 === 1).filter((n, i) => i % every === 0).filter((n, i) => i % parts === +part);
  const b = await chromium.launch(), q = [...ns];
  let bad = 0, done = 0, pages = 0, mx = [0];
  await Promise.all([0, 1].map(async () => {
    const p = await (await b.newContext({viewport: {width: 1060, height: 900}})).newPage();
    await p.addInitScript(v => localStorage.setItem('shulchan', JSON.stringify({vol: v, tab: 'daf'})), vol);
    p.on('pageerror', e => { bad++; console.log('ERR', e.message); });
    let n = q[0];
    await p.goto(`http://localhost:${process.env.PORT || 8123}/#${n}-daf`);
    while ((n = q.shift()) !== undefined) {
      await p.evaluate(n => { location.hash = n + '-daf'; }, n);
      await p.waitForFunction(n => document.body.dataset.ready === n + '-daf', n, {timeout: 40000});
      const r = await p.evaluate(async ([n, vol]) => {
        const k = (n - 1) / 10 | 0, J = u => fetch(u).then(r => r.json()), len = s => s.replace(/\s+/g, '').length;
        let want = 0;
        if (vol === 'tur') (await J(`data/${k}.json`)).forEach(R => ['tur', 'by', 'bach', 'ex'].forEach(x => R[x].forEach(p => p.forEach(t => { want += len(t[0]); }))));
        else {
          const {heb, info, loadIndex} = await import('./js/core.js'); await loadIndex();
          const [sa, mb, kh, bh] = await Promise.all([['sa'], ['mb', 'mb'], ['kh'], ['mb', 'bh']].map(async ([f, b]) => { const x = await J(`data/${f}/${k}.json`); return (b ? x[b] : x).find(r => r.n === n); }));
          const title = sa.t || info(n).title; if (title) want += len(title) + 1;
          sa.s.forEach((s, i) => { if (i) want += heb(i + 1).length; s.forEach(([, t]) => { want += len(t.replace(/\{(\d+)\}/g, (_, d) => `(${heb(+d)})`)); }); });
          [[mb], [kh], [bh, 1]].forEach(([x, tag]) => {
            const seen = {};
            (x.p || []).concat((x.x || []).map(([h, t]) => (h && h + ':') + t)).forEach(t => { want += len(t); });
            x.c.forEach(([s, q, t, no], i) => { want += len(q + t) + (tag ? (seen[s] ? 0 : len(`[סעיף${heb(s)}]`)) : len(`(${heb(no || i + 1)})`)); seen[s] = 1; });
          });
        }
        const all = [...document.querySelectorAll('.ln:not(.sh)')].reduce((a, e) => a + len(e.textContent), 0);
        let over = 0, hit = 0;
        document.querySelectorAll('.page').forEach(q => {
          const B = [...q.querySelectorAll('.ln')].map(e => ({l: e.offsetLeft, r: e.offsetLeft + e.offsetWidth, t: e.offsetTop + 3, b: e.offsetTop + e.offsetHeight - 3}));
          B.forEach(x => { if (x.l < 42 || x.r > 958 || x.b > 1392) over++; });
          B.sort((x, y) => x.t - y.t);
          for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length && B[j].t < B[i].b; j++) if (B[i].l + 2 < B[j].r && B[j].l + 2 < B[i].r) hit++;
        });
        return {pages: document.querySelectorAll('.page').length, all, want, over, hit};
      }, [n, vol]);
      pages += r.pages; done++; if (r.pages > mx[0]) mx = [r.pages, n];
      if (r.all !== r.want || r.over || r.hit) { bad++; if (bad < 12) console.log(n, JSON.stringify(r)); }
    }
  }));
  console.log({vol, done, pages, bad, longest: mx});
  await b.close();
  process.exitCode = bad ? 1 : 0;
})();
