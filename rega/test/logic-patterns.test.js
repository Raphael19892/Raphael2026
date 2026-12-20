'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/logic.js');

const at = (y, mo, d, h = 12, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const pause = (t, decision, extra) => Object.assign({ t, type: 'pause', decision }, extra);

test('hourHistogram counts attempts by local hour', () => {
  const ev = [pause(at(2026, 12, 20, 22, 5), 'skip'), pause(at(2026, 12, 20, 22, 50), 'open'), pause(at(2026, 12, 20, 7, 0), 'skip')];
  const h = L.hourHistogram(ev);
  assert.equal(h.length, 24);
  assert.equal(h[22], 2);
  assert.equal(h[7], 1);
  assert.equal(h.reduce((a, b) => a + b, 0), 3);
});

test('peakWindow finds the busiest two-hour window, also across midnight', () => {
  const h = new Array(24).fill(0);
  h[23] = 3; h[0] = 4; h[13] = 5;
  assert.deepEqual(L.peakWindow(h), { start: 23, end: 1, count: 7 });
  assert.equal(L.peakWindow(new Array(24).fill(0)), null);
});

test('topReasons sorts reasons by count and skips empty ones', () => {
  const ev = [
    pause(at(2026, 12, 20, 9), 'skip', { reason: 'habit' }),
    pause(at(2026, 12, 20, 10), 'skip', { reason: 'boredom' }),
    pause(at(2026, 12, 20, 11), 'open', { reason: 'boredom' }),
    pause(at(2026, 12, 20, 12), 'open'),
  ];
  assert.deepEqual(L.topReasons(ev), [{ reason: 'boredom', count: 2 }, { reason: 'habit', count: 1 }]);
});

test('surfStats averages urge strength before and after surfing', () => {
  const ev = [
    { t: at(2026, 12, 20, 9), type: 'surf', before: 8, after: 3 },
    { t: at(2026, 12, 20, 10), type: 'surf', before: 6, after: 4 },
    { t: at(2026, 12, 20, 11), type: 'surf', before: 7 },
  ];
  assert.deepEqual(L.surfStats(ev), { count: 2, avgBefore: 7, avgAfter: 3.5, avgDrop: 3.5 });
  assert.deepEqual(L.surfStats([]), { count: 0, avgBefore: null, avgAfter: null, avgDrop: null });
});

test('weekCompare splits the last 14 days into this week and the week before', () => {
  const ev = [pause(at(2026, 12, 20), 'skip'), pause(at(2026, 12, 14), 'open'), pause(at(2026, 12, 13), 'open'), pause(at(2026, 12, 6), 'open')];
  const w = L.weekCompare(ev, '2026-12-20');
  assert.equal(w.cur.attempts, 2);
  assert.equal(w.prev.attempts, 1);
});

test('friction adds time and a hold step in quiet hours or over budget', () => {
  const profile = { baseDelay: 8, quietOn: true, quietFrom: '23:00', quietTo: '07:00', budget: 30 };
  assert.deepEqual(L.friction({ now: new Date(2026, 11, 20, 15, 0), attemptsBefore: 1, profile, usedToday: 10 }),
    { delay: 10, quiet: false, overBudget: false, hold: false });
  assert.deepEqual(L.friction({ now: new Date(2026, 11, 20, 23, 30), attemptsBefore: 0, profile, usedToday: 10 }),
    { delay: 13, quiet: true, overBudget: false, hold: true });
  assert.deepEqual(L.friction({ now: new Date(2026, 11, 20, 15, 0), attemptsBefore: 0, profile, usedToday: 30 }),
    { delay: 13, quiet: false, overBudget: true, hold: true });
  const off = Object.assign({}, profile, { quietOn: false });
  assert.equal(L.friction({ now: new Date(2026, 11, 20, 23, 30), attemptsBefore: 0, profile: off, usedToday: 0 }).quiet, false);
});

test('programDay counts from the start day and stops at the last day', () => {
  assert.equal(L.programDay(null, '2026-12-20'), 0);
  assert.equal(L.programDay('2026-12-20', '2026-12-20'), 1);
  assert.equal(L.programDay('2026-12-20', '2026-12-25'), 6);
  assert.equal(L.programDay('2026-12-01', '2026-12-30'), 21);
  assert.equal(L.programDay('2026-12-22', '2026-12-20'), 0);
});

test('prune keeps only recent events', () => {
  const now = at(2026, 12, 20);
  const ev = [{ t: now - 200 * 86400000 }, { t: now - 10 * 86400000 }, { t: now }];
  assert.equal(L.prune(ev, now, 180).length, 2);
});

test('formatMinutes writes minutes, or hours and minutes', () => {
  assert.equal(L.formatMinutes(0), "0 דק'");
  assert.equal(L.formatMinutes(45), "45 דק'");
  assert.equal(L.formatMinutes(75), "1:15 שע'");
  assert.equal(L.formatMinutes(120), "2:00 שע'");
});

test('suggestAlts prefers ideas that fit the reason and the hour, and skips hidden ones', () => {
  const alts = [
    { id: 'walk', when: 'day', good: ['boredom'] },
    { id: 'water', when: 'any', good: [] },
    { id: 'call', when: 'any', good: ['boredom', 'lonely'] },
    { id: 'read', when: 'any', good: ['boredom'] },
    { id: 'sleep', when: 'night', good: ['tired'] },
  ];
  const zero = () => 0;
  const day = L.suggestAlts(alts, { reason: 'boredom', hour: 14, hidden: ['read'] }, 2, zero).map(a => a.id);
  assert.deepEqual(day, ['walk', 'call']);
  const night = L.suggestAlts(alts, { reason: 'tired', hour: 23, favs: ['water'] }, 2, zero).map(a => a.id);
  assert.deepEqual(night, ['sleep', 'water']);
});

test('insights explain patterns in plain Hebrew once there is enough data', () => {
  const ev = [];
  for (let d = 10; d <= 20; d++) ev.push(pause(at(2026, 12, d, 22, 15), d % 2 ? 'skip' : 'open', { reason: 'boredom' }));
  const out = L.insights({ events: ev, todayKey: '2026-12-20', labels: { boredom: 'שעמום' } });
  const ids = out.map(i => i.id);
  assert.ok(ids.includes('peak'));
  assert.ok(out.find(i => i.id === 'peak').text.includes('22:00'));
  assert.ok(out.find(i => i.id === 'reason').text.includes('שעמום'));
  assert.deepEqual(L.insights({ events: [], todayKey: '2026-12-20', labels: {} }), []);
});
