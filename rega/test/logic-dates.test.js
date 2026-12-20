'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/logic.js');

// Local times below are Israel time (tests run with TZ=Asia/Jerusalem).
const at = (y, mo, d, h = 12, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

test('dayKey gives the local calendar day', () => {
  assert.equal(L.dayKey(at(2026, 12, 20, 23, 59)), '2026-12-20');
  assert.equal(L.dayKey(at(2026, 12, 21, 0, 1)), '2026-12-21');
  assert.equal(L.dayKey(at(2026, 1, 5, 9)), '2026-01-05');
});

test('addDays moves across months and years', () => {
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(L.addDays('2026-12-20', 0), '2026-12-20');
});

test('daysBetween counts calendar days, also across a DST change', () => {
  // Israel summer time started on Friday 27 March 2026.
  assert.equal(L.daysBetween('2026-03-26', '2026-03-28'), 2);
  assert.equal(L.daysBetween('2026-12-20', '2026-12-13'), -7);
  assert.equal(L.daysBetween('2026-10-24', '2026-10-26'), 2);
});

test('lastDays lists n days ending today, oldest first', () => {
  assert.deepEqual(L.lastDays('2026-12-02', 3), ['2026-11-30', '2026-12-01', '2026-12-02']);
});

test('delayFor grows with each attempt today and stops at the maximum', () => {
  assert.equal(L.delayFor(0), 8);
  assert.equal(L.delayFor(1), 10);
  assert.equal(L.delayFor(3), 14);
  assert.equal(L.delayFor(50), 20);
  assert.equal(L.delayFor(2, { base: 5, step: 1, max: 30 }), 7);
});

test('isQuiet handles daytime and overnight windows', () => {
  const night = new Date(2026, 11, 20, 23, 30);
  const early = new Date(2026, 11, 21, 6, 59);
  const morning = new Date(2026, 11, 21, 7, 0);
  assert.equal(L.isQuiet(night, '23:00', '07:00'), true);
  assert.equal(L.isQuiet(early, '23:00', '07:00'), true);
  assert.equal(L.isQuiet(morning, '23:00', '07:00'), false);
  assert.equal(L.isQuiet(new Date(2026, 11, 21, 14, 0), '13:00', '15:00'), true);
  assert.equal(L.isQuiet(new Date(2026, 11, 21, 15, 0), '13:00', '15:00'), false);
  assert.equal(L.isQuiet(night, '10:00', '10:00'), false, 'an empty window is never quiet');
});
