// The runtime message catalog: every language has every message, translations only use placeholders that the
// English message provides, and every NOVA purpose label exists in every language.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MSG, msg, msgIn, quoted, joinT } from '../shared/i18n/msg.js';
import { PURPOSES } from '../shared/i18n/purposes.js';
import { PURPOSE_HE, purposeT } from '../shared/novaAssess.js';
import { LANG_CODES } from '../shared/langs.js';

const holes = (s) => new Set([...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
// Placeholders a translation may add: the grams of a household unit, which English writes inside {unit}.
const EXTRA_OK = { as_fibreItemUnit: ['unitG'] };

test('every language has the same message keys as English, none of them empty', () => {
  assert.deepEqual(Object.keys(MSG).sort(), [...LANG_CODES].sort());
  const en = Object.keys(MSG.en).sort();
  for (const l of LANG_CODES) {
    assert.deepEqual(Object.keys(MSG[l]).sort(), en, `${l} has different keys`);
    for (const [k, v] of Object.entries(MSG[l])) assert.ok(typeof v === 'string' && v.trim(), `${l}.${k} is empty`);
  }
});

test('translations only use placeholders that the English message provides', () => {
  for (const l of LANG_CODES) {
    for (const [k, v] of Object.entries(MSG[l])) {
      const allowed = new Set([...holes(MSG.en[k]), ...(EXTRA_OK[k] || [])]);
      for (const h of holes(v)) assert.ok(allowed.has(h), `${l}.${k} uses {${h}}, which English does not provide`);
    }
  }
});

test('evidence tags in translations match the English message', () => {
  const refs = (s) => [...String(s).matchAll(/\[ref:([\w-]+)\]/g)].map((m) => m[1]).sort();
  for (const l of LANG_CODES) {
    for (const [k, v] of Object.entries(MSG[l])) assert.deepEqual(refs(v), refs(MSG.en[k]), `${l}.${k} cites different studies`);
  }
});

test('numbers are formatted per language, never as -0, and unknown keys fail loudly', () => {
  assert.equal(msgIn('en', 'u_g'), 'g');
  assert.throws(() => msgIn('en', 'no_such_key'), /Unknown message/);
  assert.equal(msgIn('xx', 'u_g'), msgIn('en', 'u_g'), 'an unknown language falls back to English');
  const t = msg('ra_strong', { strong: -0, ok: 2.25 });
  for (const l of LANG_CODES) {
    assert.doesNotMatch(t[l], /-0\b/, l);
    assert.doesNotMatch(t[l], /\{\w+\}/, `${l} left a placeholder unfilled`);
  }
});

test('quotes and lists follow each language', () => {
  const q = quoted('E471');
  assert.equal(q('en'), '“E471”');
  assert.equal(q('fr'), '« E471 »');
  assert.equal(q('ru'), '«E471»');
  const list = joinT([{ en: 'salt', ar: 'ملح' }, { en: 'sugar', ar: 'سكر' }]);
  assert.equal(list('en'), 'salt, sugar');
  assert.equal(list('ar'), 'ملح، سكر');
});

test('every NOVA purpose label exists in every language', () => {
  for (const p of Object.keys(PURPOSE_HE)) {
    const t = purposeT(p);
    for (const l of LANG_CODES) assert.ok(t[l] && t[l].trim(), `${p} has no ${l} label`);
  }
  for (const p of Object.keys(PURPOSES)) assert.ok(p in PURPOSE_HE, `${p} is translated but is not a NOVA purpose`);
});
