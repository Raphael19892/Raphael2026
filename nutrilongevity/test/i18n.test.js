// Every interface language is complete: same keys as English, same {placeholders}, nothing left untranslated.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LANGS, LANG_CODES, normLang, pick, langName } from '../shared/langs.js';

const src = fs.readFileSync(new URL('../public/js/i18n.js', import.meta.url), 'utf8');
const start = src.indexOf('const D = {');
const D = new Function(`return ${src.slice(start + 10, src.indexOf('\n};', start) + 2)}`)();
const EN = Object.fromEntries(Object.entries(D).map(([k, v]) => [k, v[0]]));
const HE = Object.fromEntries(Object.entries(D).map(([k, v]) => [k, v[1]]));
const holes = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
// Strings that are the same in every language (names, units, symbols).
const SAME_OK = new Set(['DASH', 'Green-Med', 'https://…', '—', 'WhatsApp', 'PDF', 'NOVA', '']);

test('language registry: six languages, direction and safe normalisation', () => {
  assert.deepEqual(LANG_CODES, ['he', 'en', 'ar', 'ru', 'fr', 'es']);
  assert.equal(LANGS.he.dir, 'rtl'); assert.equal(LANGS.ar.dir, 'rtl'); assert.equal(LANGS.ru.dir, 'ltr');
  assert.equal(normLang('ar-IL'), 'ar'); assert.equal(normLang('pt-BR'), 'en'); assert.equal(normLang(undefined, 'he'), 'he');
  assert.equal(pick({ en: 'x', he: 'י' }, 'fr'), 'x', 'missing language falls back to English');
  assert.equal(langName('ru'), 'Russian');
  // Arabic numbers use Western digits, as on food labels.
  assert.equal((1234.5).toLocaleString(LANGS.ar.num, { maximumFractionDigits: 1 }).replace(/[^\d]/g, ''), '12345');
});

test('Hebrew is complete and keeps placeholders', () => {
  for (const k of Object.keys(EN)) {
    assert.ok(HE[k] != null, `he: ${k}`);
    assert.equal(holes(HE[k]), holes(EN[k]), `he placeholders: ${k}`);
  }
});

for (const code of ['ar', 'ru', 'fr', 'es']) {
  test(`${LANGS[code].english}: every key translated, placeholders kept, no stray keys`, async () => {
    const T = (await import(`../public/js/i18n/${code}.js`)).default;
    const missing = Object.keys(EN).filter((k) => T[k] == null);
    const extra = Object.keys(T).filter((k) => !(k in EN));
    const badHoles = Object.keys(T).filter((k) => k in EN && holes(T[k]) !== holes(EN[k]));
    // Single words can legitimately match (French 'Potassium'); whole phrases identical to English were not translated.
    const untranslated = Object.keys(T).filter((k) => T[k] === EN[k] && !SAME_OK.has(EN[k]) && /[a-z]{4}/i.test(EN[k]) && / /.test(EN[k].trim()) && EN[k].length > 12);
    assert.deepEqual(missing, [], `${code} missing`);
    assert.deepEqual(extra, [], `${code} unknown keys`);
    assert.deepEqual(badHoles, [], `${code} placeholders`);
    assert.deepEqual(untranslated, [], `${code} left in English`);
    // Trailing spaces that the code relies on (text + name) are kept.
    assert.ok(T.swapTo.endsWith(' ') || T.swapTo.endsWith('ـ '), `${code}: swapTo needs a trailing space`);
  });
}
