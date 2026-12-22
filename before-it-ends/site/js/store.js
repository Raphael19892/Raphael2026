// Where the list lives: one document per item in the viewer's own corner of the artifact's database, which nobody else can
// read, not even the page's owner. A copy with no database (opened on its own) keeps the list in the browser instead.
import { real } from './dates.js';
const KEY = 'before-it-ends', HELD = KEY + ':unsent';
const disk = {
  read(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } },
  write(k, v) { try { v.length ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); return true; } catch { return false; } },
};
export const sound = d => !!d && typeof d === 'object' && typeof d.k === 'string' && real(d.e) && [d.n ?? '', d.t ?? ''].every(s => typeof s === 'string') && (d.s === undefined || Array.isArray(d.s)) && (d.l === undefined || Number.isFinite(d.l));
// An item that was changed here and meanwhile somewhere else too: their version, with only what was changed here on top
export function merge(base, mine, theirs) {
  const out = { ...theirs };
  for (const k of new Set([...Object.keys(base), ...Object.keys(mine)])) if (JSON.stringify(mine[k]) !== JSON.stringify(base[k])) { if (mine[k] === undefined) delete out[k]; else out[k] = mine[k]; }
  return out;
}

// tell() is called whenever list() or the state may have changed. state is one of
//   wait, slow   no answer yet, at first and after ten seconds      live   answered
//   lost         cut off for good                                   local, memory   kept in this browser, or nowhere
export function shelf(tell) {
  const seen = new Map(), mine = new Map();                         // what the store holds, and what was changed here and is not there yet
  const me = { state: 'wait', bad: false, list, save, drop, retry, start }; let col = null, sure = false, timer = 0;

  function list() { const all = new Map(seen); for (const [id, w] of mine) w.data ? all.set(id, w.data) : all.delete(id); return [...all].filter(([, d]) => sound(d)).map(([id, d]) => ({ ...d, id })); }
  function wish(id, data) { const w = mine.get(id) || { base: seen.get(id) }; mine.set(id, Object.assign(w, { data, u: data?.u ?? Date.now(), tried: 0 })); push(id); settle(); }
  function save(id, d) { const { id: _, ...data } = d; wish(id, { ...data, u: Date.now() }); }
  function drop(id) { wish(id, null); }
  function retry() { for (const [id, w] of mine) { w.tried = 0; push(id); } settle(); }

  // One write at a time for each item. A new item goes at once; a change to an old one waits until the store has answered,
  // because the copy on the screen may be from an earlier visit
  function push(id) {
    const w = mine.get(id); if (!w || w.going) return; if (!col) { if (me.state === 'local' || me.state === 'memory') keep(); return; } if (w.base && !sure) return;
    const now = seen.get(id), data = w.data, sent = data && w.base && now && now.u !== w.base.u && now.u !== w.last ? merge(w.base, data, now) : data, ref = col.doc(id);
    w.going = true; w.last = sent?.u;
    (sent ? ref.set(sent) : ref.delete()).then(() => {
      w.going = false; sent ? seen.set(id, sent) : seen.delete(id); w.base = sent || undefined; if (w.data === data) mine.delete(id); else push(id); settle();
    }, e => {
      w.going = false; if (e?.code === 'invalid_argument' && !seen.size) return stay();                  // someone who may look but not write
      if (!w.tried++ && !['invalid_argument', 'quota_exceeded', 'revoked', 'not_granted'].includes(e?.code)) { w.nap = true; setTimeout(() => { w.nap = false; push(id); settle(); }, 700 + Math.random() * 900); } settle();
    });
  }
  function settle() { me.bad = [...mine.values()].some(w => !w.going && !w.nap && (w.tried || me.state === 'lost')); disk.write(HELD, me.bad ? [...mine].map(([id, w]) => [id, w.data, w.u, w.base]) : []); tell(); }
  // What an earlier visit could not send, or kept in the browser, goes up now, unless the store has something newer
  function bring() {
    const left = [...disk.read(KEY).map(([id, d]) => [id, d, d?.u || 0]), ...disk.read(HELD)]; disk.write(KEY, []); disk.write(HELD, []);
    for (const [id, data, u, base] of left) { const now = seen.get(id); if (!mine.has(id) && (data ? sound(data) : now) && (!now || (now.u || 0) < u)) mine.set(id, { base: now && (base || now), data, u, tried: 0 }); }
  }

  // The browser's own storage
  function keep() { for (const [id, w] of mine) w.data ? seen.set(id, w.data) : seen.delete(id); mine.clear(); me.state = disk.write(KEY, [...seen]) ? 'local' : 'memory'; }
  function stay() { col = null; clearTimeout(timer); me.bad = false; for (const [id, d] of disk.read(KEY)) if (!seen.has(id) && !mine.has(id)) seen.set(id, d); keep(); tell(); }

  async function start() {
    timer = setTimeout(() => { if (me.state === 'wait') { me.state = 'slow'; tell(); } }, 10000);
    let db = null, id = null; try { const [d, u] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]); db = d; id = db && await u?.id(); } catch { db = null; }
    if (!db || !id) { addEventListener('storage', e => { if (e.key === KEY && !col) { seen.clear(); for (const [k, d] of disk.read(KEY)) seen.set(k, d); tell(); } }); return stay(); }
    col = db.collection('data/users/' + id); for (const k of mine.keys()) push(k);
    col.onSnapshot(snap => {
      if (!col) return; seen.clear(); for (const d of snap.docs) seen.set(d.id, d.data());
      if (!snap.metadata.fromCache && !sure) { sure = true; clearTimeout(timer); me.state = 'live'; bring(); for (const k of [...mine.keys()]) push(k); }
      tell();
    }, () => { clearTimeout(timer); me.state = 'lost'; settle(); });
  }
  return me;
}
