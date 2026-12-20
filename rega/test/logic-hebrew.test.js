'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/logic.js');

test('gematria writes Hebrew numerals with geresh and gershayim', () => {
  assert.equal(L.gematria(1), 'א׳');
  assert.equal(L.gematria(10), 'י׳');
  assert.equal(L.gematria(15), 'ט״ו');
  assert.equal(L.gematria(16), 'ט״ז');
  assert.equal(L.gematria(29), 'כ״ט');
  assert.equal(L.gematria(30), 'ל׳');
  assert.equal(L.gematria(345), 'שמ״ה');
  assert.equal(L.gematria(5787), 'תשפ״ז', 'thousands are dropped, as in year numbers');
  assert.equal(L.gematria(5800), 'ת״ת');
});
