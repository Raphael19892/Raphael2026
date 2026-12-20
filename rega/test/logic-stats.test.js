'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/logic.js');

const at = (y, mo, d, h = 12, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const pause = (t, decision, extra) => Object.assign({ t, type: 'pause', decision }, extra);

const events = [
  pause(at(2026, 12, 19, 22, 10), 'open', { minutes: 10, reason: 'boredom' }),
  pause(at(2026, 12, 20, 8, 0), 'skip', { reason: 'habit' }),
  pause(at(2026, 12, 20, 13, 5), 'open', { minutes: 5, reason: 'message' }),
  pause(at(2026, 12, 20, 22, 40), 'skip', { reason: 'boredom' }),
  { t: at(2026, 12, 20, 13, 10), type: 'timeup', decision: 'extend', minutes: 2 },
  { t: at(2026, 12, 20, 13, 12), type: 'timeup', decision: 'stop' },
  { t: at(2026, 12, 20, 22, 41), type: 'surf', before: 8, after: 3 },
  { t: at(2026, 12, 20, 22, 45), type: 'alt', id: 'water' },
];

test('daySummary counts attempts, decisions and chosen minutes for one day', () => {
  assert.deepEqual(L.daySummary(events, '2026-12-20'), {
    attempts: 3, skipped: 2, opened: 1, chosenMinutes: 7, stops: 1, extends: 1, surfs: 1, alts: 1,
  });
  assert.equal(L.daySummary(events, '2026-12-18').attempts, 0);
});

test('rangeSummary adds up the days between two keys, inclusive', () => {
  const s = L.rangeSummary(events, '2026-12-19', '2026-12-20');
  assert.equal(s.attempts, 4);
  assert.equal(s.opened, 2);
  assert.equal(s.chosenMinutes, 17);
});

test('reclaimedMinutes credits each skipped attempt with the usual session length', () => {
  assert.equal(L.reclaimedMinutes(events, 10), 20);
  assert.equal(L.reclaimedMinutes(events, 12, '2026-12-20', '2026-12-20'), 24);
  assert.equal(L.reclaimedMinutes(events, 10, '2026-12-19', '2026-12-19'), 0);
});

test('usedMinutes prefers measured phone minutes over chosen minutes', () => {
  assert.equal(L.usedMinutes(events, '2026-12-20'), 7);
  assert.equal(L.usedMinutes(events, '2026-12-20', { ms: 31 * 60000 + 29000 }), 31);
});

test('budgetStatus reports what is left and whether the budget was passed', () => {
  assert.deepEqual(L.budgetStatus(12, 30), { used: 12, budget: 30, left: 18, over: false, ratio: 0.4 });
  assert.deepEqual(L.budgetStatus(45, 30), { used: 45, budget: 30, left: 0, over: true, ratio: 1.5 });
  assert.equal(L.budgetStatus(5, 0).ratio, 1, 'a zero budget counts as full, never divides by zero');
});

test('streak counts days in budget back from today, and the best run since the start', () => {
  const native = {
    '2026-12-15': { ms: 50 * 60000 },  // over a 30 minute budget
    '2026-12-16': { ms: 20 * 60000 },
    '2026-12-17': { ms: 10 * 60000 },
    '2026-12-18': { ms: 0 },
    '2026-12-19': { ms: 25 * 60000 },
    '2026-12-20': { ms: 40 * 60000 },  // over again
    '2026-12-21': { ms: 5 * 60000 },
  };
  const s = L.streak(events, '2026-12-21', { budget: 30, startKey: '2026-12-14', native });
  assert.deepEqual(s, { current: 1, best: 4 });
});

test('streak is zero when today is already over budget, and empty days count as good', () => {
  const native = { '2026-12-21': { ms: 90 * 60000 } };
  assert.equal(L.streak([], '2026-12-21', { budget: 30, startKey: '2026-12-19', native }).current, 0);
  assert.deepEqual(L.streak([], '2026-12-21', { budget: 30, startKey: '2026-12-19' }), { current: 3, best: 3 });
  assert.deepEqual(L.streak([], '2026-12-21', { budget: 30, startKey: '2026-12-25' }), { current: 0, best: 0 });
});
